import "server-only";

/** Quiet for longer than this, and a proxy may think the connection is dead. */
const PING_MS = 10_000;
const encoder = new TextEncoder();

/**
 * A response sent piece by piece, as server-sent events. A stream that ends without a `done` or an `error` event was
 * interrupted (server stopped, network lost): the page must say so and not show it as a whole answer.
 * `work` gets a signal that fires when the reader leaves.
 */
export function eventStream(left: AbortSignal, work: (send: (event: string, data: object) => void, signal: AbortSignal) => Promise<void>) {
  const gone = new AbortController();
  const signal = AbortSignal.any([left, gone.signal]);
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (text: string) => {
        if (signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          gone.abort(); // closed under us
        }
      };
      const send = (event: string, data: object) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      write(`:${" ".repeat(1024)}\n\n`); // Safari shows nothing before 1 KB
      const ping = setInterval(() => write(": ping\n\n"), PING_MS);
      try {
        await work(send, signal);
      } catch (error) {
        if (!signal.aborted) {
          // The name only: a message could hold what the student wrote.
          console.error("rafiqi: answer failed:", error instanceof Error ? error.name : "error");
          send("error", { error: "server" });
        }
      } finally {
        clearInterval(ping);
        try { controller.close(); } catch {}
      }
    },
    cancel() { gone.abort(); },
  });
  return new Response(body, { headers: {
    "Content-Type": "text/event-stream; charset=utf-8",
    // no-transform: compression keeps the pieces until it has enough of them. X-Accel-Buffering: same for nginx.
    "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no",
  } });
}
