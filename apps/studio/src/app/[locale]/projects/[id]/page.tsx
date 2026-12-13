import { peekAccessToken } from '@artloupe/auth/server';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { logout } from '@/app/[locale]/actions';
import { RunPanel } from '@/components/project/run-panel';
import { env } from '@/env';
import { Link } from '@/i18n/navigation';
import { readProject } from '@/lib/projects/read-project';
import { tools } from '@/lib/projects/workspace';

/**
 * One project: its reference photograph, and the analysis the artist can start and follow.
 *
 * **It reads the project as the artist.** `readProject` asks PostgREST with the artist's own
 * token, so RLS answers whether this project is theirs, and a project that is absent and one
 * that is somebody else's are the same 404 the rest of the app returns. A session whose token
 * Supabase refuses, such as the demo provider's, owns nothing and gets that 404 too.
 *
 * The token is only peeked at. A Server Component cannot write cookies, so the refresh-or-destroy
 * path in `getAccessToken` would throw here. An expired token gets a notice with the sign-out
 * action instead, which runs where the cookie can be cleared, and leads back to sign-in.
 *
 * The id is checked for UUID shape before anything is asked of the database. A path segment is
 * caller-controlled text, and it is interpolated into a PostgREST filter.
 *
 * The photograph is served through the image route rather than a signed URL, so `img-src` stays
 * `'self'`. The run panel is the only client component; everything else renders on the server.
 */
const PROJECT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ProjectPageProps {
  searchParams?: Promise<{ tool?: string }>;
  params: Promise<{ locale: string; id: string }>;
}

const ProjectPage = async ({ params, searchParams }: ProjectPageProps) => {
  const { locale, id } = await params;

  if (!PROJECT_ID_PATTERN.test(id)) {
    notFound();
  }

  const token = await peekAccessToken();
  if (token.state === 'none' || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    notFound();
  }

  const tp = await getTranslations('project');
  const learning = await getTranslations('learning');

  if (token.state === 'expired') {
    return (
      <div className="flex flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{tp('title')}</h1>
        <p role="alert" className="text-sm">
          {tp('sessionExpired')}
        </p>
        <form action={logout.bind(null, locale)}>
          <button type="submit" className="text-sm underline underline-offset-4">
            {tp('signInAgain')}
          </button>
        </form>
      </div>
    );
  }

  const read = await readProject({
    supabaseUrl: env.SUPABASE_URL,
    anonKey: env.SUPABASE_ANON_KEY,
    accessToken: token.accessToken,
    projectId: id,
  });
  if (!read.ok && read.reason === 'not-found') {
    notFound();
  }

  if (!read.ok) {
    return (
      <div className="flex flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{tp('title')}</h1>
        <p role="alert" className="text-sm">
          {tp('unavailable')}
        </p>
      </div>
    );
  }

  const { project } = read;
  const query = await searchParams;
  const requested = tools.find((tool) => tool === query?.tool);
  const studio = await getTranslations('studio');
  const medium = await getTranslations('intake.media');
  const skills = await getTranslations('intake.skills');
  const intent = project.intent;
  const mediumName = typeof intent?.medium === 'string' ? medium(intent.medium) : '';
  const time =
    typeof intent?.time_budget_minutes === 'number'
      ? tp('plan.minutes', { minutes: intent.time_budget_minutes })
      : '';
  const level = typeof intent?.skill_level === 'string' ? skills(intent.skill_level) : '';

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
      <Link href="/home" className="inline-flex min-h-11 items-center text-sm underline">
        {tp('backToProjects')}
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {project.title || mediumName || tp('title')}
        </h1>
        {!project.latestRun ? (
          <p className="text-sm text-muted-foreground">{tp('planPending')}</p>
        ) : null}
        <nav aria-label={tp('title')} className="flex gap-5 py-3 text-sm font-medium text-primary">
          <a href="#reference">{studio('reference')}</a>
          <a href="#run-heading">{studio('studies')}</a>
          <a href="#plan-heading">{studio('plan')}</a>
        </nav>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:items-start">
        <figure id="reference" className="flex flex-col gap-2 lg:sticky lg:top-6">
          {project.original ? (
            // A plain <img>: the bytes come from the app's own image route, already private and
            // cached, and `next/image` would add a second, public cache in front of them.
            // oxlint-disable-next-line nextjs/no-img-element
            <img
              src={`/api/images/${project.original.storageKey}`}
              alt={tp('photoAlt')}
              width={project.original.widthPx}
              height={project.original.heightPx}
              className="max-h-[65vh] w-full rounded-md border bg-muted/30 object-contain"
            />
          ) : (
            <p className="text-sm text-muted-foreground">{tp('noOriginal')}</p>
          )}
          <figcaption className="text-xs text-muted-foreground">{tp('referenceLabel')}</figcaption>
          <p className="font-medium">{[mediumName, time, level].filter(Boolean).join(' · ')}</p>
          {typeof intent?.goal === 'string' ? (
            <p className="max-h-36 overflow-auto break-words text-sm">{intent.goal}</p>
          ) : null}
        </figure>

        <RunPanel
          key={project.latestRun?.runId ?? project.projectId}
          projectId={project.projectId}
          {...(project.original ? { reference: '/api/images/' + project.original.storageKey } : {})}
          {...(requested ? { requested } : {})}
          {...(project.workspace
            ? { workspace: project.workspace, revision: project.revision ?? 0 }
            : {})}
          {...(project.previousResult ? { previousResult: project.previousResult } : {})}
          initialRunId={project.latestRun?.runId ?? null}
          {...(project.latestRun?.result ? { initialResult: project.latestRun.result } : {})}
        />
      </div>

      <Link href="/learn" className="inline-flex min-h-11 items-center underline">
        {learning('link')}
      </Link>
      <div>
        <Link className="text-sm underline underline-offset-4" href="/projects/new">
          {tp('startAnother')}
        </Link>
      </div>
    </div>
  );
};

export default ProjectPage;
