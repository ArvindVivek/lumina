// KL Web 1.1.9, from kitchenlabs-kit/web/kl-web/lib/pulse-react.ts. Kit-owned: change it in the kit, then run scripts/sync-web-kit.sh.
"use client";

import { useEffect } from "react";
import { startPulse } from "./pulse";

/** Put it once in app/layout.tsx, inside <body>. It draws nothing. */
export function Pulse() {
  useEffect(startPulse, []);
  return null;
}
