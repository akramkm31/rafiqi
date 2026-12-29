import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { costOf, withBudget } from "@/server/assistant/budget";
import { maxRetries } from "@/server/assistant/config";

/**
 * Rafiqi's loop: ask Claude, run the tools it asks for, ask again, at most MAX_CALLS times.
 * Written by hand rather than with the SDK's tool runner, because every call to the API must first
 * reserve its own worst cost (withBudget), and the runner sends its requests itself.
 */
const MODEL = "claude-opus-5-5";
const MAX_TOKENS = 3000;
export const MAX_CALLS = 4;
const CALL_TIMEOUT_MS = 40_000;
const RUN_TIMEOUT_MS = 90_000;
/** Longer results are cut: a tool must not be able to fill the context, or the bill. */
const MAX_RESULT = 8_000;

type Messages = Anthropic.Beta.BetaMessageParam[];
type Block = Anthropic.Beta.BetaContentBlock;

export interface AgentTool<S extends z.ZodObject = z.ZodObject> {
  name: string;
  description: string;
  input: S;
  /** What the model may read. The student's identity comes from the session, never from `input`. */
  run: (input: z.infer<S>, signal: AbortSignal) => Promise<unknown>;
}
/** Checks `run` against `input`, then forgets the exact type so that tools fit in one list. */
export const defineTool = <S extends z.ZodObject>(tool: AgentTool<S>) => tool as unknown as AgentTool;

export type AgentEvent = { type: "text"; text: string } | { type: "tool"; name: string };

export interface CallStats {
  model: string;
  /** Until the first visible word, or until the end when the call only asked for tools. */
  firstMs: number;
  totalMs: number;
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  microUsd: number;
}

export interface AgentResult {
  /**
   * answered: the text sent is the whole answer.
   * refused: a safety filter stopped it. Everything already shown must be withdrawn.
   * cut: the answer is incomplete.
   */
  outcome: "answered" | "refused" | "cut";
  text: string;
  calls: CallStats[];
}

export interface AgentRun {
  /** Never changes from one student to the next: it is cached, with the tools. */
  system: string;
  /** About this student and this moment. Kept after the cached part. */
  context?: string;
  history: Messages;
  tools: AgentTool[];
  /** Ends the work when the student leaves. */
  signal: AbortSignal;
  emit: (event: AgentEvent) => void;
}

let client: Anthropic | undefined;

/** Rejects when the signal fires, so that a tool that never answers cannot hold the run. */
function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(signal.reason);
    if (signal.aborted) return stop();
    signal.addEventListener("abort", stop, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}

/**
 * What the next request must repeat. After a switch to a fallback model, the API refuses the thinking
 * and tool calls that the first model wrote before the switch.
 */
function toRepeat(content: Block[]) {
  const last = content.findLastIndex((b) => b.type === "fallback");
  return content.filter((b, i) => i >= last || b.type === "text" || b.type === "fallback");
}

async function runTool(call: Anthropic.Beta.BetaToolUseBlock, tools: AgentTool[], signal: AbortSignal): Promise<Anthropic.Beta.BetaToolResultBlockParam> {
  const answer = (content: string, is_error = false) => ({ type: "tool_result" as const, tool_use_id: call.id, content, is_error });
  const tool = tools.find((t) => t.name === call.name);
  if (!tool) return answer("Unknown tool.", true);
  const input = tool.input.safeParse(call.input);
  if (!input.success) return answer(`Invalid input: ${z.prettifyError(input.error)}`.slice(0, 500), true);
  try {
    const text = JSON.stringify(await untilAborted(tool.run(input.data, signal), signal)) ?? "null";
    return answer(text.length > MAX_RESULT ? `${text.slice(0, MAX_RESULT)} [cut: ask for something narrower]` : text);
  } catch (error) {
    if (signal.aborted) throw error;
    // The name only: the message could hold something about the student.
    console.error(`rafiqi: tool ${tool.name} failed:`, error instanceof Error ? error.name : "error");
    return answer("This tool is not working right now. Say so, do not guess the answer.", true);
  }
}

export async function runAgent({ system, context, history, tools, signal: left, emit }: AgentRun): Promise<AgentResult> {
  client ??= new Anthropic();
  const api = client;
  const signal = AbortSignal.any([left, AbortSignal.timeout(RUN_TIMEOUT_MS)]);
  const request = {
    model: MODEL,
    max_tokens: MAX_TOKENS,
    betas: ["server-side-fallback-2026-07-01" as const],
    fallbacks: "default" as const,
    output_config: { effort: "low" as const },
    system: [
      { type: "text" as const, text: system, cache_control: { type: "ephemeral" as const } },
      ...(context ? [{ type: "text" as const, text: context }] : []),
    ],
    // The inputs are a few words, so they are not streamed and the API checks them itself. Zod checks them again.
    tools: tools.map((t) => ({
      name: t.name, description: t.description,
      input_schema: z.toJSONSchema(t.input) as Anthropic.Beta.BetaTool.InputSchema,
    })),
  };
  const messages: Messages = [...history];
  const calls: CallStats[] = [];
  let text = "";

  for (let n = 1; ; n++) {
    signal.throwIfAborted();
    const body = { ...request, messages, tool_choice: { type: n < MAX_CALLS ? "auto" as const : "none" as const } };
    // One byte counts as one token, which is generous in every language.
    const inputTokens = Buffer.byteLength(JSON.stringify(body)) + 500;
    const separate = text !== "";
    const reply = await withBudget({ kind: "agent", model: MODEL, inputTokens, maxTokens: MAX_TOKENS, timeoutMs: CALL_TIMEOUT_MS }, async (report) => {
      const start = performance.now();
      let first: number | undefined;
      // The SDK's own timeout stops at the first bytes, so the whole call has its own limit.
      const stream = api.beta.messages.stream(body, {
        maxRetries: maxRetries(), timeout: CALL_TIMEOUT_MS, signal: AbortSignal.any([signal, AbortSignal.timeout(CALL_TIMEOUT_MS)]),
      });
      // Replaced by the real use at the end. If the student leaves before, this is the most the call can have cost,
      // instead of the whole reservation, which also covers a second attempt that never took place.
      stream.on("streamEvent", (event) => {
        if (event.type === "message_start") report({ model: event.message.model, usage: { ...event.message.usage, output_tokens: MAX_TOKENS } });
      });
      stream.on("text", (delta) => {
        if (!delta) return;
        // Two calls that both speak make two paragraphs.
        const piece = first === undefined && separate ? `\n\n${delta}` : delta;
        first ??= performance.now();
        text += piece;
        emit({ type: "text", text: piece });
      });
      const message = await stream.finalMessage();
      report(message);
      const end = performance.now(), used = message.usage;
      calls.push({
        model: message.model, firstMs: Math.round((first ?? end) - start), totalMs: Math.round(end - start),
        input: used.input_tokens, cacheRead: used.cache_read_input_tokens ?? 0, cacheWrite: used.cache_creation_input_tokens ?? 0,
        output: used.output_tokens, microUsd: costOf(message).cost,
      });
      return message;
    });

    const stop = reply.stop_reason as string;
    if (stop === "refusal") return { outcome: "refused", text: "", calls };
    if (stop === "end_turn" || stop === "stop_sequence") return { outcome: text.trim() ? "answered" : "cut", text, calls };
    // Any other stop may have cut a tool call in the middle: nothing is run.
    const content = toRepeat(reply.content);
    const asked = content.filter((b) => b.type === "tool_use");
    if (stop !== "tool_use" || !asked.length || n >= MAX_CALLS) return { outcome: "cut", text, calls };

    messages.push({ role: "assistant", content: content as Anthropic.Beta.BetaContentBlockParam[] });
    for (const { name } of asked) emit({ type: "tool", name });
    // All the results go back in one message, in the order they were asked for.
    messages.push({ role: "user", content: await Promise.all(asked.map((call) => runTool(call, tools, signal))) });
  }
}
