// KL Web 1.1.9, from kitchenlabs-kit/web/kl-web/lib/pulse.ts. Kit-owned: change it in the kit, then run scripts/sync-web-kit.sh.
// Anonymous usage numbers: one running summary per visit, sent to /api/pulse about once a minute while the app is in use.
// Guide and rules: kitchenlabs-kit docs/standards/usage-numbers.md. The other half is pulse-route.ts.
//
// It never gets in the way: no answer is read and a failed send is dropped, because the next one carries everything.
// Nothing is created, stored or sent when the visitor turned it off, when the browser asks not to be tracked,
// in automated browsers, or on localhost.

const PERSON = "kl-pulse", OFF = "kl-pulse-off", DAY = 864e5;
/** The random number is thrown away after this long, so nobody is followed for good. */
const KEEP = 90 * DAY;
const TICK = 5;
/** Seconds of use between two messages. The store counts somebody as "here now" for 150 seconds. */
const EVERY = 60;
/** With no touch, key or movement for this long, the clock stops: an open tab is not somebody using the app. */
const IDLE = 120_000;

export interface PulseMessage {
  id: string; person: string; seq: number; age: number; active_s: number;
  codes: string[]; counts: Record<string, number>;
}

export interface PulseHost {
  store: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  /** True in tests, on localhost, and when the browser asks not to be tracked. */
  quiet: boolean;
  send(body: string): void;
  now(): number;
  id(): string;
}

const NAME = /^[a-z][a-z0-9_]{0,29}$/;

export function createPulse(host: PulseHost) {
  let person = "", age = 0, visit = "", seq = 0, active = 0, next = TICK, touched = host.now(), on = false, dirty = false;
  let counts: Record<string, number> = {}, codes: string[] = [];
  const room = (name: string) => on && NAME.test(name) && (name in counts || Object.keys(counts).length < 40);

  function start() {
    if (on || host.quiet) return;
    const t = host.now();
    try {
      if (host.store?.getItem(OFF)) return;
      const old = JSON.parse(host.store?.getItem(PERSON) ?? "null") as { id: string; born: number } | null;
      const good = old && typeof old.id === "string" && old.born <= t && t - old.born < KEEP ? old : { id: host.id(), born: t };
      if (good !== old) host.store?.setItem(PERSON, JSON.stringify(good));
      person = good.id;
      age = Math.floor(t / DAY) - Math.floor(good.born / DAY); // whole UTC days, like the store
    } catch {
      person = host.id(); // private mode: this visit counts as a new person
      age = 0;
    }
    visit = host.id(); seq = 0; active = 0; next = TICK; counts = {}; codes = []; touched = t; on = true;
  }

  function send() {
    if (!on || !dirty || active < TICK) return;
    dirty = false;
    host.send(JSON.stringify({ id: visit, person, seq: ++seq, age, active_s: active, codes, counts } satisfies PulseMessage));
  }

  return {
    get enabled() { return on; },
    start,
    /** Somebody touched, typed or moved. Call it yourself for things the page cannot see, such as a gamepad or a playing video. */
    touch() { touched = host.now(); },
    /** Every five seconds, with whether the page is in front. */
    tick(visible: boolean) {
      if (!on || !visible || host.now() - touched > IDLE) return;
      active += TICK; dirty = true;
      if (active >= next) { next = active + EVERY; send(); }
    },
    /** The page is being hidden or closed. */
    leave() { send(); },
    /** Counts something that happened: pulse.add("photo_saved"). Never put anything a person typed in a name. */
    add(name: string, n = 1) { if (room(name) && Number.isFinite(n)) { counts[name] = (counts[name] ?? 0) + n; dirty = true; } },
    /** Keeps the highest value of a visit. The name must start with top_, so days are joined by their highest and not added up. */
    most(name: `top_${string}`, n: number) { if (room(name) && Number.isFinite(n) && n > (counts[name] ?? 0)) { counts[name] = n; dirty = true; } },
    /** A short code for something that failed, once a visit: pulse.fault("save-failed"). Never the error's text. */
    fault(code: string) { if (on && /^[a-z0-9-]{1,40}$/.test(code) && codes.length < 12 && !codes.includes(code)) { codes.push(code); dirty = true; } },
    /** The visitor's switch. Off forgets the random number; on starts as somebody new. */
    set(allowed: boolean) {
      try { if (allowed) host.store?.removeItem(OFF); else { host.store?.setItem(OFF, "1"); host.store?.removeItem(PERSON); } } catch { /* private mode */ }
      if (allowed) start(); else { on = false; counts = {}; codes = []; }
    },
  };
}

export type Pulse = ReturnType<typeof createPulse>;

const nothing: PulseHost = { store: null, quiet: true, send() {}, now: () => Date.now(), id: () => "" };

function browserHost(): PulseHost {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  let store: Storage | null = null;
  try { store = localStorage; } catch { /* blocked */ }
  return {
    store,
    quiet: nav.webdriver || nav.doNotTrack === "1" || nav.globalPrivacyControl === true || /^(localhost|127\.|\[::1\])/.test(location.hostname),
    send(body) { void fetch("/api/pulse", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {}); },
    now: () => Date.now(),
    id: () => crypto.randomUUID(),
  };
}

/** The one pulse of this page. On the server it does nothing. */
export const pulse: Pulse = createPulse(typeof window === "undefined" ? nothing : browserHost());

let running = false;
/** Starts the clock. Call once, in the browser; React apps use <Pulse /> from pulse-react.ts. */
export function startPulse() {
  if (running || typeof window === "undefined") return;
  running = true;
  pulse.start();
  for (const e of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) addEventListener(e, pulse.touch, { passive: true, capture: true });
  setInterval(() => pulse.tick(document.visibilityState === "visible"), TICK * 1000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") pulse.leave(); });
  addEventListener("pagehide", () => pulse.leave());
}
