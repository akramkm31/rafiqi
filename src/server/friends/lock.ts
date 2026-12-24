import { mkdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/** A lock left by a crashed process is taken over after this long. A change takes milliseconds. */
const STALE = 10_000, GIVE_UP = 15_000;
const queues = new Map<string, Promise<unknown>>();

async function acquire(lock: string) {
  const until = Date.now() + GIVE_UP;
  for (;;) {
    try {
      await writeFile(lock, "", { flag: "wx", mode: 0o600 });
      return;
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      // Windows answers EPERM while the previous lock is still being removed.
      if ((code !== "EEXIST" && code !== "EPERM") || Date.now() > until) throw e;
    }
    const s = await stat(lock).catch(() => undefined);
    if (s && Date.now() - s.mtimeMs > STALE) {
      const old = `${lock}.${process.pid}.${Math.random().toString(36).slice(2)}`;
      await rename(lock, old).then(() => unlink(old)).catch(() => {});
    }
    await new Promise((r) => setTimeout(r, 5 + Math.random() * 20));
  }
}

/** Runs `fn` alone, also against other server processes that share the data folder. */
export function withLock<T>(folder: string, fn: () => Promise<T>): Promise<T> {
  const run = (queues.get(folder) ?? Promise.resolve()).then(async () => {
    await mkdir(folder, { recursive: true });
    const lock = path.join(folder, "amitie.lock");
    await acquire(lock);
    try {
      return await fn();
    } finally {
      await unlink(lock).catch(() => {});
    }
  });
  queues.set(folder, run.catch(() => {}));
  return run;
}
