import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import { entryMessages } from './page.fixtures';

vi.mock('next-intl/server', () => ({
  getTranslations: () => Promise.resolve((key: string) => entryMessages[key] ?? key),
}));

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => entryMessages[key] ?? key }));

vi.mock('@/env', () => ({
  env: {
    NEXT_PUBLIC_STUDIO_URL: undefined,
    NEXT_PUBLIC_OPERATIONS_URL: undefined,
  },
}));

import EntryPage from './page';

const renderPage = async (searchParams: { next?: string } = {}) =>
  render(await EntryPage({ searchParams: Promise.resolve(searchParams) }));

// @trace flow=platform.shell category=functionality
describe('Entry landing page', () => {
  it('renders the headline and supporting copy', async () => {
    await renderPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Two surfaces, one studio');
  });

  // The header renders the mark beside the wordmark, so the page's display copy must
  // not be announced either — two "Art Loupe" readings for one brand.
  it('renders the logo decoratively', async () => {
    const { container } = await renderPage();

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(1);
  });

  // @trace category=a11y
  it('has no accessibility violations', async () => {
    const { container } = await renderPage();

    expect(await axe(container)).toHaveNoViolations();
  });
});

// @trace flow=platform.shell category=functionality
describe('launch panels', () => {
  it('renders both surfaces with their own headings', async () => {
    await renderPage();

    expect(screen.getByRole('heading', { level: 2, name: 'Artist Studio' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Operations Control' }),
    ).toBeInTheDocument();
  });

  /**
   * A screenshot cannot tell a scoped panel from a plain card, and the
   * class is the entire mechanism by which a panel renders its app's palette — so it
   * is asserted here, and the values behind it are pinned in fascia's contrast suite.
   */
  it('scopes the operations panel to its app palette', async () => {
    const { container } = await renderPage();

    expect(container.querySelector('.theme-operations')).not.toBeNull();
  });

  // Entry's ambient tokens already are the studio skin; a `.theme-studio` class
  // would mean those values had acquired a second home.
  it('leaves the studio panel on the ambient skin', async () => {
    const { container } = await renderPage();

    expect(container.querySelector('.theme-studio')).toBeNull();
  });

  it('badges only Operations as authorized-access', async () => {
    await renderPage();

    expect(screen.getAllByText('Authorized access only')).toHaveLength(1);
  });

  it('links directly to both apps without requiring a checkbox', async () => {
    await renderPage();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('link', { name: 'Launch App' })).toHaveAttribute(
      'href',
      'http://localhost:3001',
    );
    expect(screen.getByRole('link', { name: 'Go to Login' })).toHaveAttribute(
      'href',
      'http://localhost:3000',
    );
  });
  it('resumes a saved link only on the matching panel', async () => {
    const next = 'http://localhost:3000/en/home?page=2';
    await renderPage({ next });
    expect(screen.getByRole('link', { name: 'Launch App' })).toHaveAttribute(
      'href',
      'http://localhost:3001',
    );
    expect(screen.getByRole('link', { name: 'Go to Login' })).toHaveAttribute('href', next);
  });
  it('preserves a Studio project link without changing the Operations destination', async () => {
    const next = 'http://localhost:3001/en/projects/123';
    await renderPage({ next });
    expect(screen.getByRole('link', { name: 'Launch App' })).toHaveAttribute('href', next);
    expect(screen.getByRole('link', { name: 'Go to Login' })).toHaveAttribute(
      'href',
      'http://localhost:3000',
    );
  });
  it('ignores an off-site resume URL', async () => {
    const { container } = await renderPage({ next: 'https://example.org/' });
    expect(container.innerHTML).not.toContain('example.org');
  });
});
