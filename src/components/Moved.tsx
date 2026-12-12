"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** An old address (from a shortcut, a widget or a reminder) that now lives on another tab. */
export function Moved({ to, seg }: { to: "/journey" | "/plan"; seg?: [string, string] }) {
  const router = useRouter();
  useEffect(() => {
    if (seg) {
      try {
        sessionStorage.setItem(`seg-${seg[0]}`, seg[1]);
      } catch {}
    }
    router.replace(to);
  }, [router, to, seg]);
  return null;
}
