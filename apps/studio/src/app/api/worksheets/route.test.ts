import { afterEach, describe, expect, it, vi } from 'vitest';

import { calendarSample } from '@/components/worksheets/calendar-sample';
import { sample } from '@/components/worksheets/samples';

import { POST } from './route';

const session = vi.hoisted(() => vi.fn());
vi.mock('@artloupe/auth/server', () => ({ getSession: session }));
vi.mock('@/env', () => ({ env: { OPENAI_API_KEY: 'test-key' } }));
const request = (format: string, topic = 'tulips', origin = 'https://studio.test') =>
  new Request('https://studio.test/api/worksheets', {
    method: 'POST',
    headers: { origin },
    body: JSON.stringify({ format, topic, locale: 'es' }),
  });
const answer = (sheet: unknown) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(sheet) } }] });
afterEach(() => {
  vi.restoreAllMocks();
});
describe('worksheet generation', () => {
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
      expect(await result.json()).toEqual(sheet);
      expect(result.headers.get('cache-control')).toContain('no-store');
      expect(provider.mock.calls[0][1]?.body).toContain('tulips');
      expect(provider.mock.calls[0][1]?.body).toContain('Spanish');
      expect((await POST(request(format))).status).toBe(429);
      expect(provider).toHaveBeenCalledTimes(1);
    },
  );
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
    const sheet = calendarSample(date, false);
    const provider = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(answer(sheet))
      .mockResolvedValueOnce(answer({ ...sheet, studies: sheet.studies.slice(1) }));
    expect((await POST(calendarRequest(13))).status).toBe(400);
    expect((await POST(request('calendar'))).status).toBe(400);
    expect((await POST(calendarRequest(2))).status).toBe(200);
    expect(provider.mock.calls[0][1]?.body).toContain('February ' + date.year);
    session.mockResolvedValue({ role: 'artist', username: 'incomplete' });
    expect((await POST(calendarRequest(2))).status).toBe(502);
  });
  it('rejects markup in a drawing', async () => {
    session.mockResolvedValue({ role: 'artist', username: 'malformed' });
    const sheet = sample('steps', false);
    sheet.studies[0].layers[0] = '<script/>';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(sheet));
    expect((await POST(request('steps'))).status).toBe(502);
  });
});
