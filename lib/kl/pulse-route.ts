// KL Web 1.1.9, from kitchenlabs-kit/web/kl-web/lib/pulse-route.ts. Kit-owned: change it in the kit, then run scripts/sync-web-kit.sh.
// The server half of the usage numbers (pulse.ts). In app/api/pulse/route.ts:
//
//   import { pulseRoute } from "@/lib/kl/pulse-route";
//   export const POST = pulseRoute("my-app");
//
// Needs NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY on the server. No Supabase package needed.
// Whatever goes wrong, the answer is the same empty 204: numbers must never be something a visitor notices.
// Network addresses are used for the limit below, in memory only, and never stored.
import "server-only";
import { clientIp, createRateLimiter } from "./rate-limit";

const MOST = 4096;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const whole = (v: unknown, most: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(most, Math.max(0, Math.round(v))) : null);

/** The message, checked and cut to size, or null. */
export function readPulse(text: string) {
  if (text.length > MOST) return null;
  let m: Record<string, unknown>;
  try { m = JSON.parse(text) as Record<string, unknown>; } catch { return null; }
  if (!m || typeof m !== "object" || !UUID.test(String(m.id)) || !UUID.test(String(m.person))) return null;
  const seq = whole(m.seq, 100_000), age = whole(m.age, 90), active_s = whole(m.active_s, 86_400);
  if (seq === null || age === null || active_s === null) return null;
  const codes = Array.isArray(m.codes) ? m.codes.filter((c): c is string => typeof c === "string" && /^[a-z0-9-]{1,40}$/.test(c)).slice(0, 12) : [];
  const counts: Record<string, number> = {};
  if (m.counts && typeof m.counts === "object" && !Array.isArray(m.counts)) {
    for (const [k, v] of Object.entries(m.counts).slice(0, 40)) { const n = whole(v, 1e9); if (/^[a-z][a-z0-9_]{0,29}$/.test(k) && n !== null) counts[k] = n; }
  }
  return { id: String(m.id), person: String(m.person), seq, age, active_s, codes, counts };
}

/** The kind of device and browser in one known word each, or null for a robot. */
export function readAgent(ua: string) {
  if (!ua || /bot|crawl|spider|headless|lighthouse|preview/i.test(ua)) return null;
  const device = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "tablet" : /iPhone|Android/.test(ua) ? "phone" : /Mac/.test(ua) ? "mac" : /Windows/.test(ua) ? "windows" : /Linux|CrOS/.test(ua) ? "linux" : "other";
  const browser = /Edg/.test(ua) ? "edge" : /Firefox|FxiOS/.test(ua) ? "firefox" : /Chrome|CriOS/.test(ua) ? "chrome" : /Safari/.test(ua) ? "safari" : "other";
  return { device, browser };
}

function sameSite(req: Request) {
  const from = req.headers.get("origin");
  try { return !!from && new URL(from).host === req.headers.get("host"); } catch { return false; }
}

export function pulseRoute(app: string, { version }: { version?: string } = {}) {
  const byPerson = createRateLimiter({ limit: 8, windowMs: 60_000 });
  // Generous, because a whole school or office can share one address.
  const byAddress = createRateLimiter({ limit: 240, windowMs: 60_000 });
  const done = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  return async function POST(req: Request): Promise<Response> {
    try {
      const agent = readAgent(req.headers.get("user-agent") ?? "");
      if (!agent || !sameSite(req) || Number(req.headers.get("content-length") ?? 0) > MOST || !byAddress.check(clientIp(req)).ok) return done();
      const message = readPulse(await req.text());
      if (!message || !byPerson.check(message.person).ok) return done();
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!url || !key) { console.error("[pulse] SUPABASE_SERVICE_ROLE_KEY or the Supabase address is not set"); return done(); }
      const land = req.headers.get("x-vercel-ip-country") ?? "";
      const res = await fetch(`${url}/rest/v1/rpc/report`, {
        method: "POST",
        headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", "content-profile": "pulse" },
        body: JSON.stringify({ name: app, v: { ...message, ...agent, version: version ?? null, country: /^[A-Z]{2}$/.test(land) ? land : null } }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) console.error("[pulse]", res.status, (await res.text()).slice(0, 200));
    } catch (e) {
      console.error("[pulse]", e instanceof Error ? e.message : e);
    }
    return done();
  };
}
