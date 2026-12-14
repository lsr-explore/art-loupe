import { fireEvent, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import en from '../../../../messages/en.json';
import es from '../../../../messages/es.json';
import ResourcesPage from './page';

const { getTranslations } = vi.hoisted(() => ({ getTranslations: vi.fn() }));
vi.mock('next-intl/server', () => ({ getTranslations }));

// @trace flow=platform.shell category=a11y
it.each([
  { locale: 'en', messages: en },
  { locale: 'es', messages: es },
])('renders the resource directory in $locale', async ({ locale, messages }) => {
  getTranslations.mockImplementation((namespace: 'studio' | 'resources') =>
    createTranslator({ locale, messages, namespace }),
  );
  const { container } = render(await ResourcesPage());
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  fireEvent.click(screen.getByRole('button', { name: messages.resources.print }));
  expect(print).toHaveBeenCalledOnce();
  print.mockRestore();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(messages.studio.resources);
  const links = screen.getAllByRole('link');
  expect(links).toHaveLength(18);
  expect(new Set(links.map((link) => link.getAttribute('href'))).size).toBe(18);
  for (const item of Object.values(messages.resources.items)) {
    const link = screen.getByText(item.title).closest('a');
    expect(link).toHaveTextContent(item.description);
    if ('credit' in item) expect(link).toHaveTextContent(item.credit);
  }
  expect(await axe(container)).toHaveNoViolations();
});
