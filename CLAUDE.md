# Lumina: operating manual

VALORANT pro-match analytics + AI coach. Next.js 16.3 (App Router), React 19, Tailwind 4, KL Web
1.0.3 (vendored in `components/kl`, `lib/kl`, `styles/kl-tokens.css`). Public showcase at
https://lumina-ten-amber.vercel.app (Vercel project `lumina`, repo ArvindVivek/lumina, deploys from
`main`). Web release standard: `kitchenlabs-kit/docs/standards/web-release-standard.md`.

## Status (2026-10-20)

- Released on bundled fixtures; every page and all API routes work without a database.
- AI: live, Claude first (`claude-haiku-5-5`), OpenAI fallback, written fallbacks last (KL Web
  1.1.6). Two real production calls answered by Claude on 2026-10-20 (see `docs/AI.md`).

## Commands

- `npm run gate`: kit check, typecheck, `eslint --max-warnings=0`, vitest, build, leak check.
- `npm run build && npm run e2e`: Playwright on `next start` (port 3561), phone + desktop, server
  `TZ=UTC`, browser `America/Los_Angeles`, `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` blank (fallbacks only).
- `npm run fixtures`: rebuild `lib/data/fixtures/matches.json` from `scripts/etl/data/events`
  (27 GB of raw GRID logs, gitignored, local only). Streams each file; ~1 minute. Run through
  `kitchenlabs-kit/scripts/kl-slot.sh`.
- `npm run screenshots`: marketing capture (`docs/marketing/capture.json`, against production).
- Heavy commands go through `kl-slot.sh`.
- Live AI check (opt-in, spends tokens): `E2E_LIVE_AI=1 npx playwright test e2e/live-ai.spec.ts --project=desktop`. Nothing else may call a model (owner rule 2026-09-29).

## Map

- `lib/data/fixture.ts` reads the fixture with fs (not `import`: tsc would type a 2 MB literal);
  `next.config.ts` traces it into every function. `lib/data/db.ts` builds the indexes;
  `lib/data/queries.ts` has the browse queries.
- `lib/analytics/*-queries.ts` replace the old Postgres RPCs, same row shapes; `*-insights.ts` add
  the plain-English readings (shared by API routes and pages); `benchmarks.ts` holds the
  pro-typical ranges they compare against.
- `lib/llm/`: `coach.ts` (the one AI call shape), `facts.ts` (compact facts + written fallbacks),
  `chat-facts.ts`, `limits.ts` (20/visitor/hour, 300/instance/day), `entity-resolver.ts`.
- Browse pages are server components, statically generated from the fixture. Interactive bits:
  `components/game/*`, `components/scenario-lab.tsx`, `components/layout/chat-panel.tsx`.

## Gotchas (with causes)

- **Fixture semantics differ from the old ETL on purpose.** The old `event-processor.ts` stored 5v5
  alive counts for every round (GRID's round-end state has no `alive` flag), read loadouts at round
  end, compared a per-player average to team thresholds (almost every round "eco"), stored 0 ms for
  every kill (events have no `gameTime`), and marked trades by checking whether the killer had
  died earlier. `build-fixtures.mjs` documents each fix. Revives aren't in `kill_events`, so replayed
  alive counts can be one low after a Sage resurrection.
- **Sides come from `rounds.team_a_side`**, never from "round ≤ 12". The old code's guess was wrong in
  overtime and whenever team A defended first.
- **GRID has no damage and no spike site.** Don't show ADR or A/B sites; the ACS-style numbers are
  not computed.
- **Team logos are banned** (they belong to the teams). Use `TeamBadge` codes. No agent or map art.
- **Dates render in UTC** (`components/lumina/format.ts`) so server and browser agree (React #418).
- **Insight thresholds** were made up for fake hackathon data ("70% traded is excellent"), which
  called every real pro below average. They now use sample quartiles in `benchmarks.ts`; rebuild
  them if the fixture changes.
- **Don't poll the live site** to wait for a deploy (Vercel bot mitigation): `vercel inspect --wait`.
- Commit author for Vercel: `Arvind Vivekanandan <18371231+ArvindVivek@users.noreply.github.com>`.

## Vercel env

`ANTHROPIC_API_KEY` (Claude, tried first) and `OPENAI_API_KEY` (fallback), server-only, production +
preview, are the only variables. The dead hackathon
ones (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`DATABASE_URL`, `GRID_API_KEY`) were removed from Vercel on 2026-10-02.

## Owner sweep (2026-10-02)
- KL Web 1.0.3 (now 1.1.6). The studio credit is "© 2026 Kitchen Labs" (`COPYRIGHT`), never "Made by"; e2e
  matches `/© \d{4} Kitchen Labs/` so the year can roll over. No email address anywhere in the app
  or its docs: `docs/PRIVACY.md` and `docs/SUPPORT.md` link https://kitchenlabs-one.vercel.app/contact.
- Scroll audit at 1280x800, 1440x900, 430x932: home and the match report show their main
  content at load. `site-footer.tsx` shows `COPYRIGHT` above Riot's notice. No layout change.
- **No AI vendor or model name where a user can see it** (owner rule 2026-10-02): UI says "AI",
  `docs/PRIVACY.md` says "a third-party AI service". `/api/analytics/llm` no longer returns a
  `model` field. `scripts/leak-check.mjs` (in the gate) fails if `/openai|gpt-|anthropic|claude/i` appears in
  `.next/static` or the prerendered `.next/server/app/**/*.{html,rsc}`. Server code, env names,
  `docs/AI.md` and `docs/CREDITS.md` (not linked from the app) keep the real names.

## Privacy and support pages (2026-12-23)
- This site has its own `/privacy` and `/support`: `docs/PRIVACY.md` and `docs/SUPPORT.md`, rendered at build time by
  `lib/legal.ts`. Edit those files and deploy. The Kitchen Labs studio site no longer lists this project or hosts
  its legal pages (owner), so never use the kit's `privacyUrl`/`supportUrl` here.
