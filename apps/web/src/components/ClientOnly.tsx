"use client";

import { useEffect, useState, type ReactNode } from "react";
import { store } from "@/lib/store";

/**
 * The library lives on the device (localStorage), so pages render in the
 * browser once it has loaded. The server sends the shell (nav, styles) right away.
 */
export function ClientOnly({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void store.hydrate().then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, []);
  return ready ? children : null;
}
