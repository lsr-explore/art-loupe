# @artloupe/studio

The artist-facing **critique and studio companion** — structured formal analysis of work
the artist supplies, alignment critique against their stated goal, palette and value
studies, and session planning. Every art-historical claim carries a citation.

## Drawing worksheets

Artists can generate practice imagery on the signed-in worksheet page.
It sends text to OpenAI and keeps illustrations out of project analysis and critique.
Set `OPENAI_API_KEY_FILE` to a readable key file or set `OPENAI_API_KEY` directly.

The worksheet maker uses one planning request and one GPT Image 2.5 Flare request
(two image requests for calendars).
These direct Studio requests are outside the Operations agent ledger.

The default worksheets use saved illustrations from `public/worksheets`. Previewing,
printing and downloading samples do not call OpenAI. To regenerate the samples from
`apps/studio`, run the following command. It makes five paid image requests and
overwrites the sample images. Append `sketches`, `steps`, `linework` or `calendar` to
refresh a single format.

```sh
node --env-file=.env.local --experimental-transform-types scripts/generate-worksheet-samples.mjs
```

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
