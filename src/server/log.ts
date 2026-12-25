/**
 * The only way to log an error that came from outside our own code. A message can quote what a student wrote (a
 * database error repeats the values it was given), so it is never written: only the kind of error, its code and
 * where it happened.
 */
export function describeError(error: unknown): string {
  const parts: string[] = [];
  let e = error;
  for (let depth = 0; depth < 4 && e instanceof Error; depth++, e = e.cause) {
    const code = (e as { code?: unknown }).code;
    // Names and codes are short identifiers. Anything else is not one, and could be data.
    const word = (v: unknown) => (typeof v === "string" && /^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(v) ? v : "");
    parts.push([word(e.name) || "Error", word(code)].filter(Boolean).join(" "));
  }
  if (!parts.length) return "not an Error";
  // The message comes first in a stack and may span lines: only what follows it is read, and only file:line.
  const stack = String((error as Error).stack ?? ""), message = String((error as Error).message);
  const after = message && stack.includes(message) ? stack.slice(stack.indexOf(message) + message.length) : message ? "" : stack;
  const at = /^\s+at .*?([\w.[\]-]{1,60}):(\d+):\d+\)?$/m.exec(after);
  return parts.join(" < ") + (at ? ` at ${at[1]}:${at[2]}` : "");
}

export const logError = (where: string, error: unknown) => console.error(`${where}: ${describeError(error)}`);
