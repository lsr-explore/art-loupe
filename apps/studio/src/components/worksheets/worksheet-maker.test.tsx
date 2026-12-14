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
  expect(container.querySelectorAll('svg[filter]')).toHaveLength(0);
  expect(container.querySelectorAll('svg[overflow="hidden"] > use[filter]')).toHaveLength(3);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(container.querySelectorAll('use[filter]')).toHaveLength(0);
});

// @trace flow=practice.worksheets category=functionality
it('offers December 2026 through December 2027 and sends the selected year with a blank theme', async () => {
  vi.setSystemTime(new Date(2026, 11, 14));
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
  expect(picker).toHaveDisplayValue('December 2026');
  expect(picker.querySelectorAll('option')).toHaveLength(13);
  fireEvent.change(picker, { target: { value: '12' } });
  expect(picker).toHaveDisplayValue('December 2027');
  expect(screen.getByRole('img', { name: /December 2027/ })).toBeVisible();
  fireEvent.change(picker, { target: { value: '8' } });
  const svg = screen.getByRole('img', { name: /August 2027/ });
  expect(svg.querySelectorAll('use')).toHaveLength(31);
  fireEvent.click(screen.getByText('Create worksheet'));
  await screen.findByRole('alert');
  expect(JSON.parse(String(provider.mock.calls[0][1]?.body))).toMatchObject({
    date: { year: 2027, month: 8 },
    topic: '',
  });
});

// @trace flow=practice.worksheets category=functionality
it.each([
  [2026, 10, 'December 2026'],
  [2027, 0, 'January 2027'],
  [2027, 1, 'February 2027'],
  [2028, 0, 'December 2027'],
] as const)(
  'defaults the demo calendar to the nearest available month for %i, index %i',
  (year, index, title) => {
    vi.setSystemTime(new Date(year, index, 14));
    render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <WorksheetMaker demo />
      </NextIntlClientProvider>,
    );
    fireEvent.change(screen.getByLabelText('Worksheet type'), { target: { value: 'calendar' } });
    expect(screen.getByLabelText('Month')).toHaveDisplayValue(title);
    expect(screen.getByRole('img')).toHaveAccessibleName(expect.stringContaining(title));
  },
);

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

// @trace flow=practice.worksheets category=functionality
it('exports prompt-only calendars without any images and restores examples locally', async () => {
  vi.setSystemTime(new Date(2026, 11, 14));
  const provider = vi.spyOn(globalThis, 'fetch');
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <WorksheetMaker demo />
    </NextIntlClientProvider>,
  );
  fireEvent.change(screen.getByLabelText('Worksheet type'), { target: { value: 'calendar' } });
  const toggle = screen.getByRole('checkbox', { name: 'Include example drawings' });
  expect(toggle).toBeChecked();
  fireEvent.click(toggle);
  const svg = screen.getByRole('img');
  if (!(svg instanceof SVGSVGElement)) throw new Error('Missing calendar SVG');
  const content = await serializeSheet(svg);
  expect(content).toContain('Snowflake');
  expect(content).toContain('31. Snowy bridge');
  expect(content).not.toMatch(/<image|<use|data:image/);
  fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2' } });
  expect(toggle).not.toBeChecked();
  expect(svg.querySelectorAll('image')).toHaveLength(0);
  fireEvent.click(toggle);
  expect(svg.querySelectorAll('use')).toHaveLength(28);
  expect(provider).not.toHaveBeenCalled();
});

// @trace flow=practice.worksheets category=functionality
it('suggests the selected month for PDF saves and restores the original tab title', () => {
  const original = document.title;
  const { unmount } = render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <WorksheetMaker />
    </NextIntlClientProvider>,
  );
  fireEvent.change(screen.getByLabelText('Worksheet type'), { target: { value: 'calendar' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Month' }), { target: { value: '1' } });
  expect(document.title).toBe('Worksheet - Jan 2027 - Art Loupe');
  fireEvent.change(screen.getByLabelText('Worksheet type'), { target: { value: 'steps' } });
  expect(document.title).toBe('Worksheet - Step by step - Art Loupe');
  unmount();
  expect(document.title).toBe(original);
});
