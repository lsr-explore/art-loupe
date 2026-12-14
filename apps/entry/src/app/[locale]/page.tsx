import { BrandLogo } from '@artloupe/fascia/components/blocks/brand-logo';
import { getTranslations } from 'next-intl/server';

import { LaunchPanels } from '@/components/entry/launch-panels';
import { appOrigins, resolveNextUrl } from '@/lib/app-origins';

interface EntryPageProps {
  searchParams: Promise<{ next?: string }>;
}

const EntryPage = async ({ searchParams }: EntryPageProps) => {
  const te = await getTranslations('entry');
  const { next } = await searchParams;

  const origins = appOrigins();
  // Preserve bookmarked resume links only for the matching launch panel.
  const resumeTo = resolveNextUrl(typeof next === 'string' ? next : undefined);
  if (resumeTo) {
    const origin = new URL(resumeTo).origin;
    if (origin === origins.studio) origins.studio = resumeTo;
    else if (origin === origins.operations) origins.operations = resumeTo;
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-10 px-6 py-16">
      <div className="flex flex-col items-center gap-8 text-center">
        <div className="relative flex flex-col items-center gap-3 text-center">
          {/*
            Mark and wordmark side by side, the wordmark stacked over two lines and the
            mark sized to span both — the proportions of the supplied lockup.

            The wordmark is HTML text beside the SVG rather than baked into the asset,
            so it stays selectable, scales with the type, and needs no second file
            per theme. `idPrefix` because the header renders a `<BrandLogo />` on this
            page too, and the default prefix would emit duplicate gradient and mask ids.
          */}
          <div className="flex items-center gap-4">
            <BrandLogo className="h-20" idPrefix="login-hero" />
            <span className="font-heading text-foreground leading-none">
              {/*
                The visual split is presentational, and the accessible name is supplied
                whole. Two block children would otherwise leave the computed name to
                implementation-specific whitespace handling, which is how a lockup ends
                up announced as "ArtLoupe".
              */}
              <span aria-hidden="true" className="block font-semibold text-3xl tracking-tight">
                Art
              </span>
              <span aria-hidden="true" className="mt-1 block font-semibold text-3xl tracking-tight">
                Loupe
              </span>
              <span className="sr-only">Art Loupe</span>
            </span>
          </div>

          <div className="flex max-w-prose flex-col gap-3">
            <h1 className="text-balance font-semibold text-3xl text-foreground tracking-tight sm:text-4xl">
              {te('title')}
            </h1>
            <p className="text-pretty text-base text-muted-foreground leading-relaxed">
              {te('description')}
            </p>
          </div>
        </div>
      </div>

      <LaunchPanels hrefs={origins} />
    </div>
  );
};

export default EntryPage;
