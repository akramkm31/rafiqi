"use client";

import { useEffect, useState } from "react";
import { rafiqiOpen } from "@/features/student/sync";

/** False until the server says yes. Asked only when `ask` is true. */
export function useRafiqiOpen(ask = true) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!ask) return;
    let live = true;
    void rafiqiOpen().then((v) => { if (live) setOpen(v); });
    return () => { live = false; };
  }, [ask]);
  return ask && open;
}
