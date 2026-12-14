import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod/v4';

export const env = createEnv({
  /**
   * Server-side environment variables — not exposed to the browser.
   * Validated at build time.
   */
  server: {
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    OPENAI_API_KEY: z.string().optional(),
    PRACTICE_METERING_KEY_FILE: z.string().optional(),
    OPENAI_API_KEY_FILE: z.string().optional(),
    ARTLOUPE_AGENT_URL: z.url().optional(),
    GCP_WIF_AUDIENCE: z.string().optional(),
    GCP_SERVICE_ACCOUNT: z.string().email().optional(),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    // Auth provider selector. Defaults to Supabase artist auth (email/password).
    // `demo` swaps in the single-super-user demo provider and is intended ONLY for
    // the hermetic e2e run — never set it in dev/deploy (the login action fails
    // closed on a missing Supabase config rather than silently allowing demo access).
    AUTH_PROVIDER: z.enum(['supabase', 'demo']).default('supabase'),
    // Supabase Auth — artist email/password sign-in, and the PostgREST/Storage calls the
    // route handlers make on the artist's behalf. The anon key is sufficient for both: it is
    // the `apikey` header PostgREST requires, while the artist's own bearer token is the real
    // credential and RLS is what decides. The service-role key is still never read by the app
    // (only the offline seed script uses it) — the deletion path in `delete-project.ts` was
    // deliberately built to need the artist's token rather than an RLS-bypassing key.
    // Optional in the schema so the `demo` provider can run without them; the login action
    // requires them for `supabase`.
    SUPABASE_URL: z.string().url().optional(),
    SUPABASE_ANON_KEY: z.string().min(1).optional(),
  },

  /**
   * Client-side environment variables — must be prefixed with NEXT_PUBLIC_.
   * Exposed to the browser bundle.
   */
  client: {
    /**
     * Public origin for this surface. Validated here rather than read raw, because
     * `new URL()` in the layout's `metadataBase` throws a bare `TypeError: Invalid URL`
     * at module evaluation for a malformed value — e.g. `localhost:3003` with no
     * protocol — which takes the app down at boot with no indication of the cause.
     */
    NEXT_PUBLIC_APP_URL: z.url().optional(),

    /**
     * Origin of the entry-point surface, which hosts the single canonical About site.
     * The shared footer links there cross-origin rather than each app shipping
     * its own translated copy. Unset, the layout falls back to
     * the local entry app on :3003.
     */
    NEXT_PUBLIC_ENTRY_URL: z.url().optional(),
  },

  /**
   * Runtime values — must match the keys defined above.
   * Destructure from process.env so Next.js can statically replace them.
   */
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    PRACTICE_METERING_KEY_FILE: process.env.PRACTICE_METERING_KEY_FILE,
    OPENAI_API_KEY_FILE: process.env.OPENAI_API_KEY_FILE,
    ARTLOUPE_AGENT_URL: process.env.ARTLOUPE_AGENT_URL,
    GCP_WIF_AUDIENCE: process.env.GCP_WIF_AUDIENCE,
    GCP_SERVICE_ACCOUNT: process.env.GCP_SERVICE_ACCOUNT,
    LOG_LEVEL: process.env.LOG_LEVEL,
    AUTH_PROVIDER: process.env.AUTH_PROVIDER,
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_ENTRY_URL: process.env.NEXT_PUBLIC_ENTRY_URL,
  },

  /**
   * Skip validation in environments where env vars aren't available
   * (e.g., Docker builds, CI linting steps).
   */
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,

  /**
   * Treat empty strings as undefined so missing vars are caught.
   */
  emptyStringAsUndefined: true,
});
