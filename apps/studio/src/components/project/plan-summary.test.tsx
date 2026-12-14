import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import type { PlanOutcome } from '@/lib/runs/run-contract';
import { PLAN_OUTCOME } from '@/lib/runs/run-events.fixtures';

import messages from '../../../messages/en.json';
import { PlanSummary } from './plan-summary';

const renderSummary = (outcome: PlanOutcome = PLAN_OUTCOME) => {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <PlanSummary outcome={outcome} />
    </NextIntlClientProvider>,
  );
};

const selectTab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));

const section = (name: RegExp) =>
  screen.getByRole('heading', { name }).closest('section') as HTMLElement;

// @trace flow=plan.synthesis category=functionality
describe('PlanSummary', () => {
  it('waits for study images before printing and preserves disclosure state', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    try {
      render(
        <NextIntlClientProvider locale="en" messages={messages}>
          <div data-print-part>
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img alt="Study" loading="lazy" />
          </div>
          <PlanSummary outcome={PLAN_OUTCOME} />
        </NextIntlClientProvider>,
      );
      const image = screen.getByRole<HTMLImageElement>('img', { name: 'Study' });
      const pending = Promise.withResolvers<void>();
      image.decode = vi.fn(() => pending.promise);
      selectTab('Review');
      const review = screen.getByRole('tabpanel', { name: 'Review' });

      fireEvent.click(screen.getByRole('button', { name: 'Print / Save as PDF' }));
      expect(image.loading).toBe('eager');
      expect(image.decode).toHaveBeenCalledOnce();
      expect(print).not.toHaveBeenCalled();
      await act(async () => pending.resolve());

      expect(print).toHaveBeenCalledOnce();
      expect(review).toBeVisible();
      expect(screen.getByRole('tab', { name: 'Review' })).toHaveAttribute('aria-selected', 'true');
    } finally {
      print.mockRestore();
    }
  });

  it('shows Plan, Stages, Materials and Review in that order and expands material evidence', () => {
    renderSummary();

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Plan',
      'Stages',
      'Materials',
      'Review',
    ]);
    expect(screen.getByRole('tabpanel', { name: 'Plan' })).toBeVisible();
    selectTab('Materials');
    const materials = within(section(/^Materials$/));
    expect(materials.getByText(/a medium hog-bristle filbert/)).toBeVisible();
    expect(materials.getByText('Cited:')).toBeVisible();
    expect(screen.queryByRole('tabpanel', { name: 'Plan' })).not.toBeInTheDocument();
  });

  it('labels every claim with its evidence class in words, not colour', () => {
    renderSummary();

    expect(screen.getAllByText('Measured:').length).toBeGreaterThan(0);
    expect(screen.getByText('Cited:')).toBeInTheDocument();
    expect(screen.getByText('Chosen:')).toBeInTheDocument();
    expect(screen.getAllByText(/measured by the Value map study/).length).toBeGreaterThan(0);
    expect(screen.getByText(/from Art Loupe fixture lessons/)).toBeInTheDocument();
    expect(
      screen.getByText(
        /because the darks carry the composition, rather than starting from the outline/,
      ),
    ).toBeInTheDocument();
  });

  it('shows the stages in order, with their minutes and the materials they use', () => {
    renderSummary();

    selectTab('Stages');
    const stages = section(/^Stages/);
    const titles = within(stages)
      .getAllByRole('heading', { level: 4 })
      .map((node) => node.textContent);
    expect(titles).toEqual(['Block in the darks — 60 minutes', 'Refine the edges — 30 minutes']);
    expect(within(stages).getByText('(90 minutes in all)')).toBeInTheDocument();
    expect(within(stages).getAllByText(/a medium hog-bristle filbert/)).toHaveLength(2);
  });

  // @trace category=safety
  it('says what the analysis set aside, and why, rather than omitting it (FR-406)', () => {
    renderSummary();

    selectTab('Review');
    const setAside = section(/^What the analysis set aside$/);
    expect(within(setAside).getByText('Perspective:')).toBeInTheDocument();
    expect(within(setAside).getByText(/no horizon is claimed/)).toBeInTheDocument();
  });

  it('shows no set-aside section when every measurement was used', () => {
    renderSummary({ ...PLAN_OUTCOME, findings: { ...PLAN_OUTCOME.findings, set_aside: [] } });
    selectTab('Review');
    expect(screen.queryByText('What the analysis set aside')).not.toBeInTheDocument();
  });

  it('says plainly when a stage rests on nothing', () => {
    renderSummary();
    selectTab('Stages');
    expect(screen.getByText('Check this step against your reference.')).toBeInTheDocument();
  });

  // @trace flow=plan.critique
  it('shows the final verdict with its open defects, and what the first review found', () => {
    renderSummary();

    expect(
      screen.getByText(/rests on no finding, lesson or choice/).closest('[role=tabpanel]'),
    ).toBe(screen.getByRole('tabpanel', { name: 'Plan' }));
    selectTab('Review');
    expect(
      screen.getByRole('heading', { name: 'Plan review: Ready, with cautions' }),
    ).toBeInTheDocument();
    expect(screen.getByText('See what changed after review')).toBeInTheDocument();
    expect(screen.getByText(/add up to 60 minutes/)).toBeInTheDocument();
  });

  // @trace flow=plan.critique
  it('says the Plan Critic found nothing when a first plan is ready', () => {
    renderSummary({
      ...PLAN_OUTCOME,
      verdicts: [{ verdict: 'READY', defects: [], summary: 'Fits.', revision: 0 }],
    });

    selectTab('Review');
    expect(screen.getByText('Ready to begin.')).toBeInTheDocument();
    expect(screen.queryByText(/revised this plan once/)).not.toBeInTheDocument();
  });

  // @trace category=a11y
  it('has no accessibility violations', async () => {
    const { container } = renderSummary();
    expect(await axe(container)).toHaveNoViolations();
  });
});

// @trace flow=plan.synthesis category=functionality
describe('saved analysis details', () => {
  it('shows findings and complete lesson text with its source', () => {
    const citation = PLAN_OUTCOME.plan.materials[0].claim.evidence;
    if (citation.kind !== 'cited') throw new Error('fixture needs a citation');
    renderSummary({
      ...PLAN_OUTCOME,
      lessons: [
        {
          lesson_id: 'saved-lesson',
          topic: 'technique',
          title: 'Saved lesson',
          text: 'Complete saved lesson text.',
          evidence: citation,
        },
      ],
    });
    selectTab('Review');
    expect(screen.getByText(PLAN_OUTCOME.findings.findings[0].text)).toBeInTheDocument();
    expect(screen.getByText('Complete saved lesson text.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View source' })).toHaveAttribute('href', citation.url);
  });
});
