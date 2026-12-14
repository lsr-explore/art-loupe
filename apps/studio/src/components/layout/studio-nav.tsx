'use client';
import { useTranslations } from 'next-intl';

import { Link, usePathname } from '@/i18n/navigation';

export const StudioNav = () => {
  const studio = useTranslations('studio');
  const path = usePathname();
  const label = useTranslations('nav')('label');
  if (path === '/demo') return null;
  return (
    <nav aria-label={label} className="border-b bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap gap-x-4 px-4 text-sm font-medium sm:px-6 md:gap-x-8">
        {(
          [
            ['projects', '/home'],
            ['tools', '/tools'],
            ['getInspired', '/get-inspired'],
            ['worksheets', '/worksheets'],
            ['drawingDice', '/drawing-dice'],
            ['learn', '/learn'],
            ['resources', '/resources'],
          ] as const
        ).map(([key, href]) => (
          <Link
            key={key}
            href={href}
            aria-current={
              path === href || (key === 'projects' && path.startsWith('/projects'))
                ? 'page'
                : undefined
            }
            className="flex min-h-12 items-center border-b-2 border-transparent text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-primary"
          >
            {studio(key)}
          </Link>
        ))}
      </div>
    </nav>
  );
};
