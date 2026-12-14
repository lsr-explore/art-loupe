import { createHmac } from 'node:crypto';

import { afterEach, describe, it, expect, vi } from 'vitest';

import { PracticeMeter, tokenCounts } from './metering';

vi.mock('@/env', () => ({ env: { ARTLOUPE_AGENT_URL: 'http://agent.test' } }));
vi.mock('@/lib/inspiration/cloud-run', () => ({ cloudRunHeaders: async () => ({}) }));
vi.mock('node:fs/promises', () => ({ readFile: async () => 's'.repeat(32) }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// @trace flow=ops.observability category=functionality
describe('practice usage', () => {
  it('groups planning and image calls and signs only model and usage metadata', async () => {
    const send = vi.fn().mockResolvedValue({ status: 204 });
    vi.stubGlobal('fetch', send);
    const meter = new PracticeMeter(false);
    await meter.call('worksheet-plan', async () =>
      Response.json({
        model: 'gpt-4.1-mini-2025-04-14',
        choices: ['private'],
        usage: {
          prompt_tokens: 100,
          completion_tokens: 10,
          prompt_tokens_details: { cached_tokens: 40 },
        },
      }),
    );
    await meter.call('worksheet-image', async () =>
      Response.json({
        data: ['private'],
        usage: {
          input_tokens: 150,
          output_tokens: 900,
          input_tokens_details: { image_tokens: 0, text_tokens: 150 },
        },
      }),
    );
    const [plan, image] = send.mock.calls.map(([url, init]) => {
      expect(String(url)).toBe('http://agent.test/internal/practice-usage');
      expect(init.body).not.toContain('private');
      expect(init.headers['X-Practice-Signature']).toBe(
        createHmac('sha256', 's'.repeat(32)).update(init.body).digest('hex'),
      );
      return JSON.parse(init.body) as { run_id: string; call_id: string };
    });
    expect(plan).toMatchObject({
      node: 'worksheet-plan',
      model: 'gpt-4.1-mini-2025-04-14',
      usage: { input_tokens: 60, cache_read_tokens: 40, output_tokens: 10 },
    });
    expect(image).toMatchObject({
      run_id: plan.run_id,
      node: 'worksheet-image',
      model: 'gpt-image-2.5-flare',
      usage: { input_tokens: 150, output_tokens: 900 },
    });
    expect(image.call_id).not.toBe(plan.call_id);
  });
  it('records missing dice usage as unknown and tolerates a failed delivery', async () => {
    const send = vi.fn().mockRejectedValue(new Error());
    vi.stubGlobal('fetch', send);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { raw } = await new PracticeMeter(true).call('worksheet-plan', async () =>
      Response.json({ choices: ['dice'] }),
    );
    expect(raw).toEqual({ choices: ['dice'] });
    expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({
      node: 'drawing-dice',
      usage: null,
    });
    expect(
      tokenCounts({
        prompt_tokens: 2,
        completion_tokens: 1,
        prompt_tokens_details: { cached_tokens: 5 },
      }),
    ).toBeNull();
  });
});
