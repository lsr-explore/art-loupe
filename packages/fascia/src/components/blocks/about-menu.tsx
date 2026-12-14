'use client';

import { Menu } from '@base-ui/react/menu';
import { ChevronDown } from 'lucide-react';

import type { AppFooterLabels } from './app-footer';

interface AboutMenuProps {
  labels: Pick<AppFooterLabels, 'about' | 'accessibility' | 'privacy' | 'terms'>;
  aboutBaseHref?: string;
}

export const AboutMenu = ({ labels, aboutBaseHref = '' }: AboutMenuProps) => (
  <Menu.Root>
    <Menu.Trigger className="inline-flex min-h-11 items-center gap-1 rounded-sm px-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-popup-open:text-foreground">
      {labels.about}
      <ChevronDown aria-hidden="true" className="size-4" />
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner align="start" sideOffset={4} className="z-50">
        <Menu.Popup className="min-w-48 rounded-lg border bg-card p-1 text-sm text-card-foreground shadow-lg outline-none">
          {(
            [
              ['about', ''],
              ['accessibility', '/accessibility'],
              ['privacy', '/privacy'],
              ['terms', '/terms'],
            ] as const
          ).map(([key, path]) => (
            <Menu.LinkItem
              key={key}
              closeOnClick
              href={`${aboutBaseHref}/about${path}`}
              className="flex min-h-11 items-center rounded-md px-3 outline-none data-highlighted:bg-muted data-highlighted:text-foreground"
            >
              {labels[key]}
            </Menu.LinkItem>
          ))}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
);
