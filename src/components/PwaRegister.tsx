"use client";

import { useEffect } from "react";

/** Registers the offline service worker (production only, so development hot-reload is never cached). */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => { /* offline mode simply stays off */ });
    }
  }, []);
  return null;
}
