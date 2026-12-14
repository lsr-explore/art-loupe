import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, it, vi } from 'vitest';

import english from '../../../messages/en.json';
import spanish from '../../../messages/es.json';
import { StudioNav } from './studio-nav';

const usePathname = vi.hoisted(() => vi.fn());
vi.mock('@/i18n/navigation', () => ({ Link: 'a', usePathname }));

afterEach(cleanup);

// @trace flow=platform.shell category=a11y
it.each([
  { locale: 'en', messages: english, label: 'Drawing dice', path: '/drawing-dice' },
  { locale: 'es', messages: spanish, label: 'Dados de dibujo', path: '/drawing-dice' },
  { locale: 'en', messages: english, label: 'Worksheets', path: '/worksheets' },
  { locale: 'es', messages: spanish, label: 'Hojas de dibujo', path: '/worksheets' },
  { locale: 'en', messages: english, label: 'Get inspired', path: '/get-inspired' },
  { locale: 'es', messages: spanish, label: 'Inspírate', path: '/get-inspired' },
])('links to the active $path page in $locale', ({ locale, messages, label, path }) => {
  usePathname.mockReturnValue(path);
  render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <StudioNav />
    </NextIntlClientProvider>,
  );
  const link = screen.getByRole('link', { name: label, current: 'page' });
  expect(link).toHaveAttribute('href', path);
});
