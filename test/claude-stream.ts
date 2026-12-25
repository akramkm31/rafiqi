/** Answers of the Claude API as the server streams them, for tests without network. */
type Part =
  | { type: "text"; text: string }
  | { type: "thinking"; signature: string }
  | { type: "tool_use"; id: string; name: string; input: unknown }
  | { type: "fallback"; from: { model: string }; to: { model: string } };

export const USAGE = { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 600, cache_creation_input_tokens: 0 };

/** `broken` closes the connection before the end of the message. */
export function claudeStream(parts: Part[], stop_reason: string, { broken = false } = {}) {
  const events: { type: string; [k: string]: unknown }[] = [{
    type: "message_start",
    message: { id: "msg_test", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { ...USAGE, output_tokens: 1 } },
  }];
  parts.forEach((part, index) => {
    const start = part.type === "text" ? { type: "text", text: "" }
      : part.type === "thinking" ? { type: "thinking", thinking: "", signature: "" }
      : part.type === "tool_use" ? { ...part, input: {} } : part;
    events.push({ type: "content_block_start", index, content_block: start });
    // In two pieces, as in real life.
    const halves = (s: string) => [s.slice(0, Math.ceil(s.length / 2)), s.slice(Math.ceil(s.length / 2))];
    if (part.type === "text") for (const text of halves(part.text)) events.push({ type: "content_block_delta", index, delta: { type: "text_delta", text } });
    if (part.type === "thinking") events.push({ type: "content_block_delta", index, delta: { type: "signature_delta", signature: part.signature } });
    if (part.type === "tool_use") for (const partial_json of halves(JSON.stringify(part.input))) events.push({ type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json } });
    events.push({ type: "content_block_stop", index });
  });
  if (!broken) events.push({ type: "message_delta", delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: USAGE.output_tokens } }, { type: "message_stop" });
  return new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
}
