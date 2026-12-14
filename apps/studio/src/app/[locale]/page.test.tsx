import { withSharedMessages } from '@artloupe/fascia/i18n/messages';
import { render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import messages from '../../../messages/en.json';

const entryOrigin = vi.hoisted(() => vi.fn<() => string | undefined>(() => 'https://entry.test'));
vi.mock('@/env', () => ({
  env: {
    get NEXT_PUBLIC_ENTRY_URL() {
      return entryOrigin();
    },
  },
}));
vi.mock('next-intl/server', () => ({
  getTranslations: async (namespace?: string) =>
    createTranslator({ locale: 'en', messages: withSharedMessages('en', messages), namespace }),
  getLocale: async () => 'en',
}));

// LoginSection pulls in the server-side auth action chain; stub it for the
// presentational landing test. Its own behaviour is covered by e2e.
vi.mock('@/components/auth/login-section', () => ({
  LoginSection: () => <div data-testid="login-section" />,
}));

import LandingPage from './page';

// @trace flow=platform.shell category=functionality
describe('Companion landing page', () => {
  it('renders the heading and the login section', async () => {
    const page = await LandingPage();
    render(page);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Artist Studio - Log In');
    expect(screen.getByTestId('login-section')).toBeInTheDocument();
    expect(screen.getByText(/18 or older/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Terms of Use' })).toHaveAttribute(
      'href',
      'https://entry.test/en/about/terms',
    );
  });

  it('renders the backdrop as a decorative image, not an announced one', async () => {
    const page = await LandingPage();
    const { container } = render(page);

    const backdrop = container.querySelector('img');
    expect(backdrop).not.toBeNull();
    // Decorative: an empty alt keeps it out of the accessibility tree entirely. A
    // described beach is noise on a login screen, and axe cannot tell a wrong
    // description from a right one.
    expect(backdrop).toHaveAttribute('alt', '');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('applies the 0.75 to the image itself rather than as a scrim over it', async () => {
    const page = await LandingPage();
    const { container } = render(page);

    // A scrim would be a separate element over the photo; the settled
    // answer puts the opacity on the image so the page background shows through.
    expect(container.querySelector('img')).toHaveClass('opacity-75');
  });

  // @trace category=a11y
  it('has no accessibility violations', async () => {
    const page = await LandingPage();
    const { container } = render(page);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('links to the local Entry terms when no origin is configured', async () => {
    entryOrigin.mockReturnValueOnce(undefined);
    render(await LandingPage());
    expect(screen.getByRole('link', { name: 'Terms of Use' })).toHaveAttribute(
      'href',
      'http://localhost:3003/en/about/terms',
    );
  });
});
