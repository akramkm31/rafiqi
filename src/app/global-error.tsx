"use client";

import { useEffect } from "react";

/** Shown when the root layout itself fails: no fonts, styles or components of the app can be relied on here. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const button = { font: "inherit", fontWeight: 700, padding: "14px 24px", borderRadius: 999, border: 0, background: "#ffb64a", color: "#0b2630", cursor: "pointer" } as const;
  return (
    <html lang="fr">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeContent: "center", gap: 16, padding: 24, textAlign: "center", fontFamily: "system-ui, sans-serif", color: "#0b2630", background: "#fff" }}>
        <title>My Rafiqi</title>
        <h1 style={{ margin: 0 }}>Quelque chose n&apos;a pas marché</h1>
        <p style={{ margin: 0 }}><span lang="en">Something went wrong.</span> <span lang="ar" dir="rtl">حدث خطأ ما.</span></p>
        <p style={{ margin: 0 }}><button type="button" onClick={() => retry()} style={button}>Réessayer</button></p>
        <p style={{ margin: 0 }}>Urgence : <a href="tel:17">17</a> · <a href="tel:14">14</a> · <a href="tel:1055">1055</a></p>
      </body>
    </html>
  );
}
