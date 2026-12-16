/* Rafiqi no longer works offline. Browsers that installed the old worker fetch this file,
   which deletes the saved pages and removes the worker. Keep it while old installs may exist. */
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("rafiqi-")).map((k) => caches.delete(k))))
      .then(() => self.registration.unregister()),
  );
});
