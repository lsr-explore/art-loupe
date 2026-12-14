import { withSharedMessages } from '@artloupe/fascia/i18n/messages';
import { render, screen, within } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import messages from '../../../../messages/en.json';
import AccessibilityPage, { generateMetadata as accessibilityMetadata } from './accessibility/page';
import AboutLayout from './layout';
import OverviewPage, { generateMetadata as overviewMetadata } from './page';
import PrivacyPage, { generateMetadata as privacyMetadata } from './privacy/page';
import TermsPage, { generateMetadata as termsMetadata } from './terms/page';

vi.mock('next-intl/server', () => ({
  getTranslations: async (namespace?: string) =>
    createTranslator({ locale: 'en', messages: withSharedMessages('en', messages), namespace }),
}));
vi.mock('@/i18n/navigation', () => ({ Link: 'a' }));

// @trace flow=platform.shell category=a11y
describe('About section', () => {
  it('explains how to interpret AI suggestions', async () => {
    render(await OverviewPage());
    expect(screen.getByText(messages.about.overview.guidance)).toBeInTheDocument();
  });
  it.each([
    ['About Art Loupe', OverviewPage, overviewMetadata],
    ['Accessibility', AccessibilityPage, accessibilityMetadata],
    ['Privacy', PrivacyPage, privacyMetadata],
    ['Terms of Use', TermsPage, termsMetadata],
  ] as const)('links all About pages from %s', async (title, page, metadata) => {
    expect(await metadata()).toEqual({ title });
    const { container } = render(await AboutLayout({ children: await page() }));
    expect(screen.getByRole('note')).toHaveTextContent(/Art Loupe is still under construction/);
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation'))
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/about', '/about/accessibility', '/about/privacy', '/about/terms']);
    if (page === PrivacyPage) {
      expect(screen.getByText(messages.about.privacy.diceStorage)).toBeInTheDocument();
      expect(screen.getByText(messages.about.privacy.diceAI)).toBeInTheDocument();
    }
    if (page === TermsPage) {
      expect(screen.getByText(/18 years of age or older/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'privacy notice' })).toHaveAttribute(
        'href',
        '/about/privacy',
      );
    }
    expect(await axe(container)).toHaveNoViolations();
  });
});
