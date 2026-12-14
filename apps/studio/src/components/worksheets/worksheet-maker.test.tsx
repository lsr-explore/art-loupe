import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, it, vi } from 'vitest';

import messages from '../../../messages/en.json';
import { sample } from './samples';
import { WorksheetMaker } from './worksheet-maker';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
// @trace flow=practice.worksheets category=functionality
it('allows an editable random topic, keeps the last result on failure and adjusts practice space locally', async () => {
  const provider = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ ...sample('linework', false), title: 'Reeds' }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  const { container } = render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <WorksheetMaker />
    </NextIntlClientProvider>,
  );
  fireEvent.change(screen.getByRole('combobox', { name: 'Worksheet type' }), {
    target: { value: 'linework' },
  });
  fireEvent.click(screen.getByText('Random topic'));
  expect(screen.getByRole('textbox')).not.toHaveValue('');
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Reeds' } });
  fireEvent.click(screen.getByText('Create worksheet'));
  await screen.findByRole('img', { name: 'Reeds' });
  expect(provider.mock.calls[0][1]?.body).toContain('Reeds');
  expect(container.querySelectorAll('svg[role="img"] rect[rx]')).toHaveLength(6);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(container.querySelectorAll('svg[role="img"] rect[rx]')).toHaveLength(0);
  expect(provider).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText('Create worksheet'));
  await screen.findByRole('alert');
  expect(screen.getByRole('img', { name: 'Reeds' })).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Worksheet type' }), {
    target: { value: 'steps' },
  });
  fireEvent.click(screen.getByRole('checkbox'));
  expect(container.querySelectorAll('path[fill^="#"]')).toHaveLength(3);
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
  expect(svg.querySelectorAll('path')).toHaveLength(31);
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
