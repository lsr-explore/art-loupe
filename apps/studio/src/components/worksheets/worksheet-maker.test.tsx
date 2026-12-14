import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, it, vi } from 'vitest';

import messages from '../../../messages/en.json';
import { serializeSheet } from './export';
import { sample } from './samples';
import { WorksheetMaker } from './worksheet-maker';

vi.mock('./grid', () => ({ locateDrawings: async () => [] }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
// @trace flow=practice.worksheets category=functionality
it('keeps linework prompt-free, retains results on failure and adjusts practice space locally', async () => {
  const provider = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ ...sample('linework', false), title: 'Reeds' }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  const { container } = render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <WorksheetMaker />
    </NextIntlClientProvider>,
  );
  expect(screen.getByText(messages.common.aiNotice)).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Secret topic' } });
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'linework' } });
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByText('Random topic')).toBeNull();
  fireEvent.click(screen.getByText('Create worksheet'));
  await screen.findByRole('img', { name: 'Reeds' });
  expect(JSON.parse(String(provider.mock.calls[0][1]?.body))).toEqual({
    format: 'linework',
    locale: 'en',
    images: true,
  });
  expect(screen.getAllByRole('combobox')).toHaveLength(1);
  expect(container.querySelectorAll('svg[role="img"] rect[rx]')).toHaveLength(6);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(container.querySelectorAll('svg[role="img"] rect[rx]')).toHaveLength(0);
  expect(provider).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText('Create worksheet'));
  await screen.findByRole('alert');
  expect(screen.getByRole('img', { name: 'Reeds' })).not.toHaveTextContent(/Prompt|Secret topic/);
  fireEvent.change(screen.getByRole('combobox', { name: 'Worksheet type' }), {
    target: { value: 'steps' },
  });
  expect(screen.getByRole('textbox')).toHaveValue('Secret topic');
  expect(container.querySelectorAll('svg[filter]')).toHaveLength(3);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(container.querySelectorAll('svg[filter]')).toHaveLength(0);
});

// @trace flow=practice.worksheets category=functionality
it('shows the selected month of this year and allows a blank theme', async () => {
  const year = new Date().getFullYear();
  const provider = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(null, { status: 503 }));
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <WorksheetMaker />
    </NextIntlClientProvider>,
  );
  fireEvent.change(screen.getByRole('combobox', { name: 'Worksheet type' }), {
    target: { value: 'calendar' },
  });
  const picker = screen.getByRole('combobox', { name: 'Month' });
  expect(picker).toHaveValue(String(new Date().getMonth() + 1));
  fireEvent.change(picker, { target: { value: '8' } });
  const svg = screen.getByRole('img', { name: new RegExp('August ' + year) });
  expect(svg.querySelectorAll('use')).toHaveLength(31);
  fireEvent.click(screen.getByText('Create worksheet'));
  await screen.findByRole('alert');
  expect(JSON.parse(String(provider.mock.calls[0][1]?.body))).toMatchObject({
    date: { year, month: 8 },
    topic: '',
  });
});

// @trace flow=practice.worksheets category=functionality
it.each([200, 502])('rotates warm-ups until the request resolves with %i', async (status) => {
  vi.useFakeTimers();
  let finish!: (response: Response) => void;
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <WorksheetMaker />
    </NextIntlClientProvider>,
  );
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'flowers' } });
  fireEvent.click(screen.getByText('Create worksheet'));
  expect(screen.getByText(messages.worksheets.warmupLines)).toBeVisible();
  expect(screen.getByText('Download SVG')).toBeDisabled();
  act(() => vi.advanceTimersByTime(7000));
  expect(screen.getByRole('timer')).toHaveTextContent('7s elapsed');
  expect(screen.getByText(messages.worksheets.warmupCircles)).toBeVisible();
  await act(async () => {
    finish(Response.json(sample('sketches', false), { status }));
  });
  expect(screen.queryByRole('timer')).toBeNull();
  expect(screen.getByText('Download SVG')).toBeEnabled();
});

// @trace flow=practice.worksheets category=a11y
it('updates the topic label and required state when switching to a calendar', () => {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <WorksheetMaker />
    </NextIntlClientProvider>,
  );
  expect(screen.getByRole('textbox', { name: messages.worksheets.topic })).toBeRequired();
  fireEvent.change(screen.getByRole('combobox', { name: messages.worksheets.format }), {
    target: { value: 'calendar' },
  });
  expect(screen.getByRole('textbox', { name: messages.worksheets.theme })).not.toBeRequired();
});

// @trace flow=practice.worksheets category=functionality
it.each(['calendar', 'sketches'])(
  'keeps the full prompt and creation time in the %s SVG',
  async (format) => {
    vi.useFakeTimers();
    const created = new Date(2026, 7, 14, 15, 42);
    vi.setSystemTime(created);
    vi.spyOn(CanvasRenderingContext2D.prototype, 'measureText').mockImplementation(
      (text) => ({ width: text.length * 7 }) as TextMetrics,
    );
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(sample('sketches', false)));
    render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <WorksheetMaker />
      </NextIntlClientProvider>,
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: format } });
    const topic = 'Birds & nests '.repeat(17).trim();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: topic } });
    await act(async () => {
      fireEvent.click(screen.getByText('Create worksheet'));
    });
    vi.advanceTimersByTime(60000);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'flowers' } });
    const svg = screen.getByRole('img');
    const lines = Array.from(
      svg.querySelectorAll('text[fill="#43595b"]'),
      (item) => item.textContent,
    );
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe('Prompt · ' + topic);
    expect(svg.textContent).toContain(
      new Intl.DateTimeFormat('en', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(created),
    );
  },
);

// @trace flow=practice.worksheets category=functionality
it('cycles through all editable random topics before repeating', () => {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <WorksheetMaker />
    </NextIntlClientProvider>,
  );
  const topics = new Set<string>();
  const field = screen.getByRole('textbox') as HTMLTextAreaElement;
  const random = screen.getByText('Random topic');
  for (let index = 0; index < Object.keys(messages.worksheets.ideas).length; index++) {
    fireEvent.click(random);
    topics.add(field.value);
    expect(field.value).not.toBe('');
  }
  expect(topics).toEqual(new Set(Object.values(messages.worksheets.ideas)));
  const previous = field.value;
  fireEvent.click(random);
  expect(field.value).not.toBe(previous);
});

// @trace flow=practice.worksheets category=functionality
it('embeds the sample JPEG once in a standalone SVG download', async () => {
  const provider = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response('jpeg', { headers: { 'Content-Type': 'image/jpeg' } }));
  const { container } = render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <WorksheetMaker />
    </NextIntlClientProvider>,
  );
  expect(provider).not.toHaveBeenCalled();
  const svg = container.querySelector<SVGSVGElement>('svg[role="img"]')!;
  const content = await serializeSheet(svg);
  expect(provider).toHaveBeenCalledWith('/worksheets/sketches-0.jpg');
  expect(content).toContain('data:image/jpeg;base64,anBlZw==');
  expect(content).not.toContain('/worksheets/');
  expect(svg.querySelectorAll('use')).toHaveLength(9);
});
