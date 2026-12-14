import { afterEach, describe, expect, it, vi } from 'vitest';

import { calendarSample } from '@/components/worksheets/calendar-sample';
import type { Worksheet } from '@/components/worksheets/model';
import { sample as illustratedSample } from '@/components/worksheets/samples';

import { POST } from './route';

const vectorFixture = ({ title, tip, studies }: Worksheet, count = 1) => ({
  title,
  tip,
  studies: studies.map(({ label }) => ({ label, layers: Array(count).fill('M10 10L90 90') })),
});
const sample = (format: 'steps' | 'linework' | 'sketches', es: boolean) =>
  vectorFixture(illustratedSample(format, es), format === 'steps' ? 3 : 1);

const session = vi.hoisted(() => vi.fn());
const readFile = vi.hoisted(() => vi.fn());
const config = vi.hoisted(() => ({ OPENAI_API_KEY: 'test-key', OPENAI_API_KEY_FILE: '/test/key' }));
vi.mock('@/lib/inspiration/cloud-run', () => ({ cloudRunHeaders: async () => ({}) }));
vi.mock('node:fs/promises', () => ({ readFile }));
vi.mock('@artloupe/auth/server', () => ({ getSession: session }));
vi.mock('@/env', () => ({ env: config }));
const request = (format: string, topic = 'tulips', origin = 'https://studio.test') =>
  new Request('https://studio.test/api/worksheets', {
    method: 'POST',
    headers: { origin },
    body: JSON.stringify({ format, topic, locale: 'es' }),
  });
const answer = (sheet: unknown) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(sheet) } }] });
afterEach(() => {
  config.OPENAI_API_KEY = 'test-key';
  readFile.mockReset();
  vi.restoreAllMocks();
});
// @trace flow=practice.worksheets category=functionality
describe('worksheet generation', () => {
  // @trace flow=practice.drawing-dice category=data
  it('generates localized dice and rejects incomplete sets', async () => {
    const faces = ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis'];
    const dice = {
      subject: faces,
      place: faces,
      light: faces,
      medium: faces,
      palette: faces,
      twist: faces,
    };
    session.mockResolvedValue({ role: 'artist', username: 'dice' });
    const provider = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(answer(dice))
      .mockResolvedValueOnce(answer({ ...dice, light: [] }));
    const response = await POST(request('dice', 'el mar'));
    expect(await response.json()).toEqual(dice);
    expect(provider.mock.calls[0][1]?.body).toContain('Spanish');
    expect(provider.mock.calls[0][1]?.body).toContain('sexually explicit or suggestive');
    expect(provider.mock.calls[0][1]?.body).toContain('el mar');
    session.mockResolvedValue({ role: 'artist', username: 'incomplete-dice' });
    expect((await POST(request('dice'))).status).toBe(502);
  });

  it('uses the shared key file when no direct key is configured', async () => {
    session.mockResolvedValue({ role: 'artist', username: 'file-key' });
    config.OPENAI_API_KEY = '';
    readFile.mockResolvedValueOnce('  file-key\n');
    const provider = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(sample('steps', true)));
    expect((await POST(request('steps'))).status).toBe(200);
    expect(readFile).toHaveBeenCalledWith('/test/key', 'utf8');
    expect(provider.mock.calls[0][1]?.headers).toMatchObject({ Authorization: 'Bearer file-key' });
  });
  // @trace category=privacy
  it('keeps unreadable and empty files private and skips OpenAI', async () => {
    session.mockResolvedValue({ role: 'artist', username: 'missing-key' });
    config.OPENAI_API_KEY = '';
    readFile.mockRejectedValueOnce(new Error('/test/key')).mockResolvedValueOnce('  \n');
    const provider = vi.spyOn(globalThis, 'fetch');
    const result = await POST(request('steps'));
    expect(result.status).toBe(503);
    expect(await result.text()).not.toContain('/test/key');
    expect((await POST(request('steps'))).status).toBe(503);
    expect(provider).not.toHaveBeenCalled();
  });
  // @trace category=security
  it('requires a session, same origin and bounded input before calling OpenAI', async () => {
    const provider = vi.spyOn(globalThis, 'fetch');
    session.mockResolvedValue(null);
    expect((await POST(request('steps'))).status).toBe(401);
    session.mockResolvedValue({ role: 'artist', username: 'test' });
    expect((await POST(request('steps', 'a', 'https://other.test'))).status).toBe(403);
    for (const topic of [' ', 'x'.repeat(241), 'x'.repeat(5000)])
      expect((await POST(request('steps', topic))).status).toBe(400);
    expect((await POST(request('other'))).status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
  });
  it.each(['linework', 'steps', 'sketches'] as const)(
    'returns validated private %s sheets and throttles repeats',
    async (format) => {
      session.mockResolvedValue({ role: 'artist', username: format });
      const sheet = sample(format, true);
      const provider = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(sheet));
      const result = await POST(request(format));
      expect(result.status).toBe(200);
      expect(readFile).not.toHaveBeenCalled();
      expect(provider.mock.calls[0][1]?.headers).toMatchObject({
        Authorization: 'Bearer test-key',
      });
      expect(await result.json()).toEqual(sheet);
      expect(result.headers.get('cache-control')).toContain('no-store');
      expect(provider.mock.calls[0][1]?.body).toContain('tulips');
      expect(provider.mock.calls[0][1]?.body).toContain('Spanish');
      expect((await POST(request(format))).status).toBe(429);
      expect(provider).toHaveBeenCalledTimes(1);
    },
  );
  // @trace category=data
  it('requests exactly one example per day and rejects missing days', async () => {
    const date = { month: 2, year: new Date().getFullYear() };
    const calendarRequest = (month: number) =>
      new Request('https://studio.test/api/worksheets', {
        method: 'POST',
        headers: { origin: 'https://studio.test' },
        body: JSON.stringify({
          format: 'calendar',
          topic: '',
          locale: 'en',
          date: { ...date, month },
        }),
      });
    session.mockResolvedValue({ role: 'artist', username: 'daily' });
    const sheet = vectorFixture(calendarSample(date, false));
    const labels = sheet.studies.map((study) => study.label);
    const plan = { title: sheet.title, tip: sheet.tip, labels };
    const provider = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(answer(plan));
    for (let start = 0; start < labels.length; start += 8) {
      provider.mockResolvedValueOnce(
        answer({ paths: sheet.studies.slice(start, start + 8).map((study) => study.layers[0]) }),
      );
    }
    provider.mockResolvedValueOnce(answer({ ...plan, labels: labels.slice(1) }));
    expect((await POST(calendarRequest(13))).status).toBe(400);
    expect((await POST(request('calendar'))).status).toBe(400);
    const result = await POST(calendarRequest(2));
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual(sheet);
    expect(provider).toHaveBeenCalledTimes(5);
    for (const [index, call] of provider.mock.calls.slice(1).entries()) {
      const body = JSON.parse(String(call[1]?.body)) as { messages: { content: string }[] };
      expect(JSON.parse(body.messages[1].content)).toEqual({
        theme: '',
        labels: labels.slice(index * 8, index * 8 + 8),
      });
    }
    expect(provider.mock.calls[0][1]?.body).toContain('February ' + date.year);
    session.mockResolvedValue({ role: 'artist', username: 'incomplete' });
    expect((await POST(calendarRequest(2))).status).toBe(502);
  });
  // @trace category=security
  it('rejects markup in a drawing', async () => {
    session.mockResolvedValue({ role: 'artist', username: 'malformed' });
    const sheet = sample('steps', false);
    sheet.studies[0].layers[0] = '<script/>';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(sheet));
    expect((await POST(request('steps'))).status).toBe(502);
  });
});

// @trace flow=practice.worksheets category=data
it.each([
  ['birds', 'en', 'Robin'],
  ['aves', 'es', 'Petirrojo'],
])(
  'pairs all 31 %s with distinct local drawings even when the plan repeats',
  async (topic, locale, first) => {
    session.mockResolvedValue({ role: 'artist', username: topic });
    const provider = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        answer({ title: 'Birds', tip: 'Try contour lines.', labels: Array(31).fill(first) }),
      );
    const result = await POST(
      new Request('https://studio.test/api/worksheets', {
        method: 'POST',
        headers: { origin: 'https://studio.test' },
        body: JSON.stringify({
          format: 'calendar',
          topic,
          locale,
          date: { month: 12, year: new Date().getFullYear() },
        }),
      }),
    );
    expect(result.status).toBe(200);
    const { studies } = (await result.json()) as { studies: { label: string; layers: string[] }[] };
    expect(studies[0].label).toBe(first);
    expect(new Set(studies.map((item) => item.label)).size).toBe(31);
    expect(new Set(studies.map((item) => item.layers[0])).size).toBe(31);
    expect(provider).toHaveBeenCalledTimes(1);
  },
);

const imageRequest = (format: string) =>
  new Request('https://studio.test/api/worksheets', {
    method: 'POST',
    headers: { origin: 'https://studio.test' },
    body: JSON.stringify({
      format,
      ...(format === 'linework' ? {} : { topic: 'birds in flight' }),
      locale: 'en',
      images: true,
      ...(format === 'calendar' ? { date: { month: 12, year: new Date().getFullYear() } } : {}),
    }),
  });
// @trace flow=practice.worksheets category=performance
it.each([
  { format: 'calendar', count: 31, pages: 2, columns: 4 },
  { format: 'sketches', count: 9, pages: 1, columns: 3 },
  { format: 'steps', count: 3, pages: 1, columns: 3 },
  { format: 'linework', count: 6, pages: 1, columns: 2 },
])(
  'plans and illustrates $format with bounded image calls',
  async ({ format, count, pages, columns }) => {
    session.mockResolvedValue({ role: 'artist', username: 'illustrated-' + format });
    const labels = Array.from({ length: count }, (_, index) => 'Bird ' + (index + 1));
    const provider = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(answer({ title: 'Birds', tip: 'Try contour lines.', labels }));
    for (let page = 0; page < pages; page++) {
      provider.mockResolvedValueOnce(
        Response.json({
          data: [{ b64_json: Buffer.from([255, 216, page, 255, 217]).toString('base64') }],
        }),
      );
    }
    const result = await POST(imageRequest(format));
    expect(result.status).toBe(200);
    expect(result.headers.get('cache-control')).toContain('no-store');
    expect(await result.json()).toMatchObject({
      title: 'Birds',
      studies: labels.map((label) => ({ label, layers: [] })),
      artwork: {
        columns,
        images: Array(pages).fill(expect.stringMatching(/^data:image\/jpeg;base64,/)),
      },
    });
    expect(provider).toHaveBeenCalledTimes(1 + pages);
    for (const [, request] of provider.mock.calls) {
      expect(request?.body).toContain('sexually explicit or suggestive');
      expect(request?.body).toContain('substitute a neutral subject');
    }
    if (format === 'linework') {
      const plan = JSON.parse(String(provider.mock.calls[0][1]?.body)) as {
        messages: { content: string }[];
      };
      expect(plan.messages[1].content).toMatch(/line control|hatching|shading/);
    }
    for (const [index, call] of provider.mock.calls.slice(1).entries()) {
      expect(call[0]).toBe('https://api.openai.com/v1/images/generations');
      expect(JSON.parse(String(call[1]?.body))).toMatchObject({
        model: 'gpt-image-2.5-flare',
        n: 1,
        prompt: expect.stringContaining(labels[index * 16]),
      });
    }
  },
);
// @trace flow=practice.worksheets category=privacy
it('rejects malformed image responses without leaking provider content', async () => {
  session.mockResolvedValue({ role: 'artist', username: 'invalid-image' });
  vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(answer({ title: 'Birds', tip: 'Tip', labels: ['Owl', 'Finch', 'Duck'] }))
    .mockResolvedValueOnce(Response.json({ data: [{ b64_json: 'PHN2Zy8+' }] }));
  const result = await POST(imageRequest('steps'));
  expect(result.status).toBe(502);
  expect(await result.text()).not.toContain('PHN2');
});

// @trace flow=practice.drawing-dice category=functionality
it('returns a retryable 429 without exposing provider details for English dice', async () => {
  session.mockResolvedValue({ role: 'artist', username: 'limited-dice' });
  const provider = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ error: 'private provider details' }, { status: 429 }));
  const response = await POST(
    new Request('https://studio.test/api/worksheets', {
      method: 'POST',
      headers: { origin: 'https://studio.test' },
      body: JSON.stringify({ format: 'dice', topic: 'the sea', locale: 'en' }),
    }),
  );
  expect(provider.mock.calls[0][1]?.body).toContain('Create six drawing dice in English');
  expect(provider.mock.calls[0][1]?.body).toContain('Draw {subject}');
  expect(response.status).toBe(429);
  expect(await response.json()).toEqual({ error: 'worksheet_unavailable' });
});
