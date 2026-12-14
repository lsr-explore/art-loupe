# @artloupe/studio

The artist-facing **critique and studio companion** — structured formal analysis of work
the artist supplies, alignment critique against their stated goal, palette and value
studies, and session planning. Every art-historical claim carries a citation.

## Drawing worksheets

The signed-in worksheet page is the only surface that can generate practice imagery.
It sends text to OpenAI and keeps illustrations out of project analysis and critique.
Set `OPENAI_API_KEY_FILE` to a readable key file or set `OPENAI_API_KEY` directly.

AI illustrations use one planning request and one GPT Image 2.5 Flare request
(two image requests for calendars). Vector line art uses text models only.
These direct Studio requests are outside the Operations agent ledger.

## Run

This app is **login-gated** by [`@artloupe/auth`](../../packages/auth/README.md), using
Supabase email/password. Set the environment first — the proxy needs it or every request
500s:

```sh
cp .env.example .env.local
# then edit: AUTH_SESSION_PASSWORD (≥32 chars) + SUPABASE_URL / SUPABASE_ANON_KEY
```

From the monorepo root:

```sh
pnpm supabase start                      # Supabase Auth must be running
./scripts/seed/seed-demo-accounts.sh     # pre-confirmed demo artist + operator
pnpm dev:studio                          # http://localhost:3001
```

Or from this directory: `pnpm dev`.

Reach this app through the entry point at <http://localhost:3003> — the acknowledgement
gate runs before the auth gate, so visiting port 3001 directly bounces you there first.

To run without Docker, set `AUTH_PROVIDER=demo` in `.env.local` and sign in with the
`DEMO_AUTH_*` credentials instead.

## Quality

Run everything: `pnpm check:all` from the monorepo root.

Per-app: `pnpm test`, `pnpm e2e`, `pnpm typecheck`, `pnpm size`.
