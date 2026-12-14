# @artloupe/entry

The public entry page at `artloupestudio.com` links to Studio and Operations
and hosts the About, Accessibility and Privacy pages. Each app handles its own
sign-in and role checks. Visitors can open either app directly.

## Run

```sh
pnpm install
pnpm dev:entry          # http://localhost:3003
```

Or from this directory: `pnpm dev`. No `.env.local` is required.

## Quality

Run everything: `pnpm check:all` from the monorepo root.

Per-app: `pnpm test`, `pnpm e2e`, `pnpm typecheck`, `pnpm size`.

## Notes

- **Token values are provisional.** `globals.css` starts from the studio palette; the per-app
  anchor shift and AA re-verification are still to come. fascia owns the token
  *contract*, each app supplies the *values*.
