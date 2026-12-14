import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';

import messages from '../../../messages/en.json';
import { CostPanel } from './cost-panel';
import { emptyReport, mixedReport } from './cost-panel.fixtures';

const withIntl = (ui: ReactNode) => (
  <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
    {ui}
  </NextIntlClientProvider>
);

const renderPanel = (props: ComponentProps<typeof CostPanel>) =>
  render(withIntl(<CostPanel {...props} />));

const rowFor = (tableName: string, rowName: string) =>
  within(screen.getByRole('table', { name: tableName }))
    .getByRole('rowheader', { name: rowName })
    .closest('tr') as HTMLElement;

// @trace flow=ops.observability category=functionality
describe('CostPanel', () => {
  it('separates current settings from historical spend and shows sub-cent costs', () => {
    const data = {
      ...mixedReport,
      active_models: [{ task: 'director', model: 'gpt-5.4', provider: 'openai' }],
      by_feature: [
        {
          ...mixedReport.totals,
          feature: 'learning' as const,
          unpriced_rows: 0,
          priced_cost_usd: '0.00000016',
        },
      ],
    };
    renderPanel({ result: { status: 'ok', data } });
    expect(rowFor('Spend by feature', 'Learning')).toHaveTextContent('$0.00000016');
    const config = screen.getByRole('region', { name: 'Active model configuration' });
    expect(config).toHaveTextContent('Project directionOpenAIgpt-5.4');
    expect(config).toHaveTextContent('Worksheet imagesOpenAIgpt-image-2.5-flare');
    expect(config).toHaveTextContent('Drawing diceOpenAIgpt-4.1-mini');
    expect(config).not.toHaveTextContent('claude-opus-5');
  });

  it('renders a real zero as $0.00', () => {
    renderPanel({ result: { status: 'ok', data: mixedReport } });
    expect(rowFor('Spend by model', 'Deterministic (no model)')).toHaveTextContent('$0.00');
  });

  it('renders an unpriced cost as the word, never as $0.00', () => {
    renderPanel({ result: { status: 'ok', data: mixedReport } });
    const row = rowFor('Spend by model', 'claude-unknown-9');
    expect(row).toHaveTextContent('Unpriced');
    expect(row).not.toHaveTextContent('$0.00');
  });

  it('states a sum with unpriced rows as a lower bound', () => {
    renderPanel({ result: { status: 'ok', data: mixedReport } });
    expect(rowFor('Spend by node', 'route')).toHaveTextContent('at least $0.0315');
    expect(rowFor('Spend by node', 'route')).toHaveTextContent('1 unpriced');
  });

  it('carries the lower bound into the spend total', () => {
    renderPanel({ result: { status: 'ok', data: mixedReport } });
    const spend = screen.getByRole('heading', { name: 'Spend' }).closest('[data-slot="card"]');
    expect(spend).toHaveTextContent('at least $0.0315');
  });

  it('says how many runs it left out', () => {
    renderPanel({
      result: { status: 'ok', data: { ...mixedReport, run_count: 120 } },
    });
    expect(screen.getByText('Showing the 2 most recent of 120 runs.')).toBeInTheDocument();
  });

  it('says so when the window is empty rather than rendering empty tables', () => {
    renderPanel({ result: { status: 'ok', data: emptyReport } });
    expect(screen.getByText(/No agent activity/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it.each([
    ['unavailable', 'This data is unavailable'],
    ['forbidden', 'not permitted'],
    ['signed-out', 'Sign in again'],
  ] as const)('explains the %s state', (status, text) => {
    renderPanel({ result: { status } });
    expect(screen.getByText(new RegExp(text))).toBeInTheDocument();
  });

  // @trace category=a11y
  it('does not rely on color to tell unpriced from zero', () => {
    renderPanel({ result: { status: 'ok', data: mixedReport } });
    const marker = rowFor('Spend by model', 'claude-unknown-9').querySelector(
      '[data-cost="unpriced"]',
    );
    // The text is the signal; the icon is decoration and is hidden from assistive technology.
    expect(marker).toHaveTextContent('Unpriced');
    expect(marker?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  // @trace category=a11y
  it('has no accessibility violations with data', async () => {
    const { container } = renderPanel({
      result: { status: 'ok', data: mixedReport },
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  // @trace category=a11y
  it('has no accessibility violations when unavailable', async () => {
    const { container } = renderPanel({ result: { status: 'unavailable' } });
    expect(await axe(container)).toHaveNoViolations();
  });
});
