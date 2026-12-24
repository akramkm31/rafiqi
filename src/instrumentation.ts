/** Runs once when the server starts, then every hour: expiry, encryption of older data, disk space, waiting alerts. */
export async function register() {
  // Written as a positive test so the edge build drops the Node-only import.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { maintain } = await import("@/server/storage/maintain");
    void maintain();
    setInterval(() => void maintain(), 3_600_000).unref();
  }
}
