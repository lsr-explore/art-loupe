'use client';

import { Badge } from '@artloupe/fascia/components/ui/badge';
import { buttonVariants } from '@artloupe/fascia/components/ui/button';
import { useTranslations } from 'next-intl';

import { LAUNCH_TARGETS, type LaunchTarget } from '@/lib/launch-targets';

/**
 * Which scoped token block each panel renders in (see globals.css).
 *
 * Studio is intentionally empty: entry's own skin *is* the studio skin, so the
 * panel inherits the ambient tokens and no `.theme-studio` block exists to apply.
 */
const PANEL_THEME: Record<LaunchTarget, string> = {
  studio: '',
  operations: 'theme-operations',
};

/** Only Operations carries the access badge. */
const HAS_ACCESS_BADGE: Record<LaunchTarget, boolean> = {
  studio: false,
  operations: true,
};

export const LaunchPanels = ({ hrefs }: { hrefs: Record<LaunchTarget, string> }) => {
  const te = useTranslations('entry');
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {LAUNCH_TARGETS.map((target) => (
        <li
          key={target}
          className={`${PANEL_THEME[target]} flex flex-col gap-4 rounded-xl bg-card p-5 text-left text-card-foreground ring-1 ring-foreground/10`}
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-heading font-medium text-base text-card-foreground">
                {te(`panels.${target}.title`)}
              </h2>
              {HAS_ACCESS_BADGE[target] ? (
                <Badge variant="secondary">{te('panels.operations.badge')}</Badge>
              ) : null}
            </div>
            <p className="text-pretty text-muted-foreground text-sm leading-relaxed">
              {te(`panels.${target}.description`)}
            </p>
          </div>

          <a
            href={hrefs[target]}
            className={buttonVariants({ size: 'sm', className: 'mt-auto w-full' })}
          >
            {te(`panels.${target}.cta`)}
          </a>
        </li>
      ))}
    </ul>
  );
};
