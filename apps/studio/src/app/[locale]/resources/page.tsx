import { PrintButton } from '@artloupe/fascia/components/blocks/print-button';
import {
  ArrowUpRight,
  BriefcaseBusiness,
  GraduationCap,
  Landmark,
  Palette,
  Pencil,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';

const groups = [
  {
    group: 'practice',
    Icon: Pencil,
    items: [
      {
        id: 'sketchKit',
        href: 'https://sketchkit.art/',
      },
      {
        id: 'lineOfAction',
        href: 'https://line-of-action.com/',
      },
      {
        id: 'kreska',
        href: 'https://kreska.art/',
      },
      {
        id: 'teacherTools',
        href: 'https://artteachertools.com/',
      },
    ],
  },
  {
    group: 'color',
    Icon: Palette,
    items: [
      {
        id: 'paintingTools',
        href: 'https://paintingtools.app/',
      },
      {
        id: 'piqe',
        href: 'https://piqe.art/',
      },
      {
        id: 'colorStudy',
        href: 'https://colorstudy.app/',
      },
    ],
  },
  {
    group: 'guidance',
    Icon: GraduationCap,
    items: [
      {
        id: 'academy',
        href: 'https://drawpaintacademy.com/',
      },
      {
        id: 'critique',
        href: 'https://www.foundmyself.com/tools/ai-art-critique',
      },
    ],
  },
  {
    group: 'studio',
    Icon: BriefcaseBusiness,
    items: [
      {
        id: 'gesso',
        href: 'https://www.gesso.work/pricing',
      },
      {
        id: 'archive',
        href: 'https://www.artworkarchive.com/',
      },
      {
        id: 'guides',
        href: 'https://alexgoddardart.com/guides-and-templates',
      },
      {
        id: 'helper',
        href: 'https://www.arthelper.com/',
      },
    ],
  },
  {
    group: 'history',
    Icon: Landmark,
    items: [
      {
        id: 'story',
        href: 'https://www.theartstory.org/',
      },
      {
        id: 'smarthistory',
        href: 'https://smarthistory.org/',
      },
      {
        id: 'timeline',
        href: 'https://www.metmuseum.org/essays/timeline-of-art-history',
      },
      {
        id: 'moma',
        href: 'https://www.moma.org/collection/',
      },
      {
        id: 'museums',
        href: 'https://artsandculture.google.com/story/10-museums-you-can-visit-from-home/nwWRKBBnEBSGKg?hl=en',
      },
    ],
  },
] as const;

export default async function ResourcesPage() {
  const studio = await getTranslations('studio');
  const resources = await getTranslations('resources');

  return (
    <div
      data-print-resources
      className="mx-auto flex w-full max-w-5xl flex-col gap-7 px-4 py-8 sm:px-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 print:mb-4">
        <div>
          <h1 className="text-3xl font-semibold">{studio('resources')}</h1>
          <p className="mt-2 text-muted-foreground print:hidden">{resources('intro')}</p>
        </div>
        <PrintButton label={resources('print')} className="print:hidden" />
      </header>
      {groups.map(({ group, Icon, items }) => (
        <section key={group}>
          <h2 className="mb-3 flex print:break-after-avoid print:mb-1 items-center gap-2 text-lg font-semibold">
            <Icon aria-hidden className="size-5 shrink-0 text-primary" />
            {resources(`groups.${group}`)}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 print:block">
            {items.map(({ id, href }) => (
              <li key={id} className="print:break-inside-avoid print:pb-3">
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-full flex-col gap-2 rounded-xl border bg-card p-5 transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring print:block print:h-auto print:border-0 print:bg-transparent print:p-0"
                >
                  <span className="flex justify-between gap-3 font-semibold">
                    {resources(`items.${id}.title`)}
                    <ArrowUpRight
                      aria-hidden
                      className="size-5 shrink-0 text-primary print:hidden"
                    />
                  </span>
                  <span className="text-sm">{resources(`items.${id}.description`)}</span>
                  {resources.has(`items.${id}.credit`) && (
                    <span className="mt-auto pt-1 text-sm text-muted-foreground print:block print:pt-0">
                      {resources(`items.${id}.credit`)}
                    </span>
                  )}
                  <span className="hidden text-sm wrap-anywhere print:block">{href}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
