import { describe, expect, it } from 'vitest';

import fixture from '../fixtures/ops-cost-parity.json';
import { costReportSchema } from './ops-cost';
import { practiceModels } from './practice-models';

// @trace flow=ops.observability category=data
describe('ops cost contract parity', () => {
  for (const [index, value] of fixture.accepts.entries())
    it(`accepts report ${index}`, () =>
      expect(costReportSchema.safeParse(value).success).toBe(true));
  for (const [index, value] of fixture.rejects.entries())
    it(`rejects report ${index}`, () =>
      expect(costReportSchema.safeParse(value).success).toBe(false));
  it('preserves the configured practice tasks and models in the operations report', () => {
    const models = Object.entries(practiceModels).map(([task, model]) => ({
      task,
      model,
      provider: 'openai',
    }));
    const report = costReportSchema.parse({ ...fixture.accepts[0], active_models: models });
    expect(report.active_models).toEqual(models);
    expect(models.map(({ task }) => task).sort()).toEqual([
      'drawing-dice',
      'worksheet-image',
      'worksheet-plan',
      'worksheet-svg',
    ]);
  });
  it('refuses a cost sent as a float', () => {
    const [report] = fixture.accepts;
    expect(
      costReportSchema.safeParse({
        ...report,
        totals: { ...report?.totals, priced_cost_usd: 0.03 },
      }).success,
    ).toBe(false);
  });
});
