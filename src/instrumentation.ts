/** Runs once when the server starts: erases expired friendship and arrival requests every hour. */
export async function register() {
  // Written as a positive test so the edge build drops the Node-only import.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { sweep } = await import("@/server/friends/store");
    const run = () => void sweep().catch((e) => console.error("amitie: cleanup failed", e));
    run();
    setInterval(run, 3_600_000).unref();
  }
}
