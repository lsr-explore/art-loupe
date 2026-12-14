# Current state

**Updated December 13, 2026 (Pacific)** · Reviewed against [main at a3d85b1](https://github.com/lsr-explore/art-loupe/commit/a3d85b1).

## 1. Snapshot

Art Loupe turns a reference photograph and the artist’s goal, medium and available time
into studies and a working plan. **The production release is blocked on artist disclosures.**
Entry still asks visitors to acknowledge synthetic data. An artist needs to understand
what happens to their photograph and confirm their rights before upload.

### What works today

- **Studio projects.** Artists can upload a reference, select a saved project, start an
  analysis and follow progress as events arrive. The agent includes the Director, visual
  analyst, Studio planner and plan critic. The analyst receives measurements from the tools.
  The [artifact gallery](../apps/studio/src/components/project/artifact-gallery.tsx) displays
  studies. The [agent](../python/services/agent/src/artloupe/agent/artifact_routes.py) can render
  grayscale, value maps, value shapes and outlines as PNGs.
- **Inspiration and learning.** Get Inspired searches Pexels and the Met. Cleveland remains
  proposed in #80. Learn supports a book corpus with file or PostgreSQL retrieval. The
  [learning validation](./learning/VALIDATION.md) describes the initial corpus and evaluation.
- **Practice.** Studio includes printable worksheets, a sketch calendar, drawing dice and
  Resources. [Worksheet samples](../apps/studio/README.md#drawing-worksheets) can be previewed
  and printed without a paid request. Generating custom worksheet illustrations sends text
  to OpenAI directly from Studio. Those calls fall outside the Operations agent ledger.
- **Operations.** Operators can inspect costs, run health and individual runs. The agent
  reads operational data using a scoped database role.
- **Local development.** [Docker Compose](../README.md#running-in-docker) runs the agent and
  all three apps alongside CLI-managed Supabase. Local Python settings load from environment
  files. See the [setup instructions](../README.md) for which settings each process reads.

### Release gates and priorities

The [project board](https://github.com/users/lsr-explore/projects/3) owns Priority and Status.
The [generated backlog](./backlog/issues.md) lists all 32 open issues, including two epics.
Its generator uses UTC for the snapshot date. Run `pnpm backlog:report` after tracker changes.

| Priority | Count | Work |
| --- | ---: | --- |
| P0 | 4 | Artist-facing policies (#57), upload commitments and rights (#56), terms and retention (#58), MediaPipe disclosure (#43) |
| P1 | 7 | Session renewal (#91), stranded runs (#88), upload cleanup (#38, #39), OCR screening (#32), schema parity (#68), cycle detection (#7) |
| P2 | 14 | Gate placement, imagery decisions, perspective and plate accuracy, testing, configuration and quality checks |
| P3 | 7 | Quality epic and Vale, magic links, small faces, eye detail and Cleveland museum search |

**Recommended next step.** Walk both direct Studio sign-in and the Entry launch path in
English and Spanish. Check that artists can reach the terms, retention policy and
[MediaPipe disclosure](./about-site/data-sent-to-google.md) before upload. The disclosure
is still a draft. Verify what happens on deletion and plan regeneration before promising
that projects remain until deletion and only the latest plan is kept. Coordinate cookie
lifetime and Operations access in #27 with the wording and rights checks in #56.

### Decisions and limitations

- **Imagery.** FR-801 currently prohibits image generation in the agent graph. Studio’s
  practice feature makes the broader statement in [settled decisions](./decision-records/settled-decisions.md)
  inaccurate. The [generated-outline proposal](./design/generated-imagery-boundary.md) still
  needs a decision in #63. ADR 0004 covers Oxlint. Keep the measured outline as the basis
  for evidence while evaluating #64. Review provider records and disclosures under #59.
- **Sessions and runs.** Callers omit token renewal. Sessions can end at access-token
  expiry (#91). Graceful shutdown attempts to record an interruption. If the final write
  exhausts its retries, a run can remain active indefinitely (#88). A stream heartbeat
  alone cannot establish worker ownership.
- **Intake.** OCR is still recorded as unscreened (#32). An unreadable insert response
  can leave a project row (#38). Failed storage cleanup can leave an object (#39).
  A retry with a new project ID does not overwrite the original key.
- **Analysis.** The overlay controls clamp points to the image (#40), and the estimator
  can misclassify in-frame vertical convergence (#42). Low-contrast content can disappear
  from measured plates without an omission report (#54). Line classification remains
  outstanding (#55).
- **Other decisions to revisit.** Whether to link cost records to runs across deletion,
  how to rotate secrets for long-lived clients, and whether to retry invalid Director
  output remain design questions. Review the [run notes](./decision-records/poc-design-notes.md)
  before changing worker ownership or the database roles.

## 2. Agent pickup notes

### December backlog review

- Closed [#48](https://github.com/lsr-explore/art-loupe/issues/48) as completed. Commit
  `51c881c` scoped all five affected persistence tests to their fixtures. They passed
  with ten existing rows in each of the three relevant tables. This supersedes the
  historical failures in the learning validation report.
- Closed #33 and #9 as not planned. Operations already consumes the shared schemas.
  Add Entry’s dependency when it has a consumer. Review per-app budgets in #8.
- Local checks reproduced the Madge startup failure under TypeScript 7 (#7), shared
  translation false positives (#6) and a large Vale backlog (#10, #11). The Python
  retrieval and OpenAI settings have readers. Unsupported AI-cache examples remain (#66).

### Run path

- Agent: `POST /runs` → `run_log.create` (recorder role; 404 for a foreign project) →
  `dispatch_run(run_job(...))` → 202. `jobs.run_job` records `started`, runs `execute_run` with
  `RunResources.progress`, then `record_terminal` `succeeded` (`RunResult`) or `failed`
  (`RunFailure`, closed `reason` list). `GET /runs/{id}/events` (`stream.follow`) replays after
  `Last-Event-ID`, polls every 0.5 s, sends a 15 s heartbeat, closes on a terminal event, 30 s
  before token expiry, or after 5 min; 204 when the cursor already sits on the final event.
- `ARTLOUPE_RUN_LOG=postgres` for real runs; the default `memory` is for tests. Recorder calls
  are bounded at 5 s (client and `statement_timeout`); progress writes at 1 s, best effort.
- Studio: `POST /api/projects/[id]/runs` and `GET /api/runs/[id]/events` add the artist's token on
  the server. The relay validates each frame against `runEventSchema` and re-frames it; a refused
  frame ends the stream with an id-less `invalid_stream` failure. `RunPanel` (client) folds events
  through `run-view.ts`. `readProject` reads project, original and latest run as the artist.

### Implementation constraints

- Every claim is `measured` | `cited` | `chosen`; an artist assertion is never evidence.
- **Project and Operations requests** forward the signed-in user's token to the agent.
  The Studio worksheet endpoint separately accepts an OpenAI key or key file.
- The agent uses scoped roles for inspiration caching, run recording and operations reads.
  See [Compose configuration](../compose.yaml) for service settings and secret mounts.
- The Python provider key helpers refuse paid keys in CI. Keep practice requests mocked
  in Studio tests and check the separate worksheet configuration before live runs.
- **The agent reads artist data only as the artist**, over HTTP (`ArtistApi`), never through
  `DATABASE_URL`. Run state is the exception, written by the recorder role.
- **A run's outcome is its final event, never an HTTP error.** Only checks before work (token
  expiry, missing key, foreign project) are HTTP errors.
- **The studio renders only validated events.** Zod runs in the relay, not the browser.
- **Server Components use `peekAccessToken`, never `getAccessToken`**, which writes a cookie when
  the token is near expiry and throws during rendering.
- **The token, the decoded photograph and the Director's client never enter `RunState`.**
- `interrupt()` sits alone in its node, or resume double-charges the ledger.
- Checkpoints live in the `langgraph` schema via `options=-csearch_path=langgraph,public`.
- An original is immutable against every verb. Deletion is objects before rows; ingest is object
  before row.
- The gate's half of routing is deterministic; completeness is checked at the producer
  (`check_accounts_for`).
- Several shared Zod schemas still strip unknown fields that Python rejects (#68).
- A cached result must cite its project's own original.
- Confidence measures the detector, never the sitter. Geometry confidence is the `min` of its
  signals. Computed vanishing points can lie outside the frame.
- Exactly one `cv2` provider (`opencv-contrib-python`); `mediapipe` pinned to `0.10.35`; share
  one landmarker per run (#43).
- Tool input must already be EXIF-oriented. `SUPABASE_JWT_SECRET` stays unset locally; it is
  read only from a mounted file.
- FR-801's check is a denylist; adding a provider means reviewing both lists.

**Stack:** pnpm + uv workspaces. Next 16.4, React 19, TypeScript 7 (read
`node_modules/next/dist/docs/` first). Oxlint and Oxfmt; no ESLint, no Biome.
`@artloupe/schemas` zod-free subpaths for client code; `run-contract.ts` imports schema types
only.

### Development and verification

Use `./scripts/docker/up.sh` for Compose or follow the [README](../README.md) for native
development. For an existing Python environment with stale script paths, run tests through
`uv run --directory python python -m pytest`. Other checks include `pnpm check:all`,
`pnpm depcruise`, `pnpm e2e` and `uv run --directory python ruff check`.

- Build all apps before `pnpm size`. The current JS limits are 300 kB each for Entry and
  Operations and 500 kB for Studio. The JS globs count all chunks despite the first-load label.
- Live model tests, real analysis runs and generated practice imagery can incur charges.
- Apply migrations through the Supabase CLI. Worktrees share the local database.
  Avoid a reset when investigating fixture failures.
- The demo provider does not supply a usable Supabase artist identity. Use a seeded
  account to exercise persisted projects.
- Check the [requirements](./design/requirements.md) and [geometry plan](./design/geometry-confidence-plan.md)
  before changing flow IDs, confidence handling or perspective controls.
