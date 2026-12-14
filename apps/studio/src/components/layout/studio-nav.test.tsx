import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, it, vi } from 'vitest';

import english from '../../../messages/en.json';
import spanish from '../../../messages/es.json';
import { StudioNav } from './studio-nav';

vi.mock('@/i18n/navigation', () => ({ Link: 'a', usePathname: () => '/worksheets' }));

afterEach(cleanup);

it.each([
  { locale: 'en', messages: english, label: 'Worksheets' },
  { locale: 'es', messages: spanish, label: 'Hojas de dibujo' },
])('links to the active worksheet page in $locale', ({ locale, messages, label }) => {
  render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <StudioNav />
    </NextIntlClientProvider>,
  );
  const link = screen.getByRole('link', { name: label, current: 'page' });
  expect(link).toHaveAttribute('href', '/worksheets');
});
