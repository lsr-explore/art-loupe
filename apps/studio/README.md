# @artloupe/studio

The artist-facing **critique and studio companion** — structured formal analysis of work
the artist supplies, alignment critique against their stated goal, palette and value
studies, and session planning. Every art-historical claim carries a citation.

## Public drawing demo

Open [/en/demo](http://localhost:3001/en/demo) or [/es/demo](http://localhost:3001/es/demo)
on Studio. Visitors can also follow the demo link on the sign-in page. Leave the
authentication provider unchanged. The page uses public WebP files and browser
canvas compositing. No credentials, project storage or AI requests are involved.
Set opacity to zero to compare the original. Download a PNG before leaving to keep a view.

Each study includes a printable example plan. Edit the English and Spanish
`plan` objects in [demo.json](src/demo.json) to change the materials, assessment,
timed stages and self-check questions. The page adds up the stage durations.
Changing a tool setting only affects the image.

The Worksheets section uses the four saved samples. Drawing dice supports local
rolls, customization, JSON import and export, and printing. Demo sets use their
own browser storage per language, separate from signed-in sets. Anyone using
the same browser profile can see those demo sets. Both sections omit generation.

### Create or update a study

1. Edit [the study list](src/demo.json). Duplicate an entry to add a study or
   edit one in place. Use a unique lowercase slug for `id`. Update the credit,
   titles and practice prompts in English and Spanish. Set `levels` to an integer
   from 2 to 10 and `shadows` to a multiple of 5 from 10 to 100.
2. For a new photo, put a licensed image in [demo-images](../../fixtures/demo-images/)
   and set `source` to its filename. Record the credit in
   [media assets](../../docs/media-assets.md). Use `perspective` for a scene with
   converging lines or `head_construction` for a portrait with a detectable face.
   Both include grayscale, value map, value shapes and outline.
3. For a new study or a change to the image, ID or structural tool, run the
   following from the repository root. Text and slider defaults need no regeneration.

   ```sh
   uv sync --directory python --all-packages
   python/.venv/bin/python scripts/build-demo.py
   ```

   The script regenerates all studies locally using OpenCV and the bundled
   MediaPipe model. Review the overlays and check both languages with
   `pnpm dev:studio`. If you rename or remove an entry, remove its obsolete
   files from `apps/studio/public/demo`. Every file there is public.
4. Commit the manifest, sources and generated files together and redeploy Studio.
   The deployed demo needs no Python service. Visitor edits never change the defaults.

## Drawing worksheets

Artists can generate practice imagery on the signed-in worksheet page.
It sends text to OpenAI and keeps illustrations out of project analysis and critique.
Set `OPENAI_API_KEY_FILE` to a readable key file or set `OPENAI_API_KEY` directly.

The worksheet maker uses one planning request and one GPT Image 2.5 Flare request
(two image requests for calendars).
These direct Studio requests are outside the Operations agent ledger.

The default worksheets use saved illustrations from `public/worksheets`. Previewing,
printing and downloading samples do not call OpenAI.

### Seasonal calendars

The picker lists the months in [calendar-prompts.json](src/components/worksheets/calendar-prompts.json).
Each row gives the English label, Spanish label and category for one day. Keep
the order aligned with the artwork. The monthly samples use everyday subjects,
seasonal activities and architecture, with no holiday themes.

Clear **Include example drawings** next to the export controls to leave room
for drawing. The preview, printout and downloaded SVG retain the daily prompts.
Rechecking the box restores the same examples locally. This display choice
does not change the cost of generating a new custom worksheet.

Each month has two 4 × 4 pen-and-ink JPEG grids in `public/worksheets/calendar`.
Name them `YYYY-MM-1.jpg` and `YYYY-MM-2.jpg`. Day 17 starts the second grid.
The renderer skips spare cells after the last day. Both languages use the same
artwork. Changing a label requires no image rebuild.

When replacing a grid, check its gutters in [calendar-boundaries.json](src/components/worksheets/calendar-boundaries.json).
Coordinates run from 0 to 400 in each direction. Place the three inner cuts
near 100, 200 and 300 in clear white space between drawings. Check the exported
SVG in both languages before publishing. The demo makes no generation requests.

### Other worksheet samples

The older generic calendar images only serve dates outside the seasonal collection.
To regenerate the generic samples from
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

Open <http://localhost:3001> directly or launch Studio from <http://localhost:3003>.

To run without Docker, set `AUTH_PROVIDER=demo` in `.env.local` and sign in with the
`DEMO_AUTH_*` credentials instead.

## Quality

Run everything: `pnpm check:all` from the monorepo root.

Per-app: `pnpm test`, `pnpm e2e`, `pnpm typecheck`, `pnpm size`.
