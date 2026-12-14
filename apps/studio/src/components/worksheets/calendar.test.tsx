import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, it } from 'vitest';

import messages from '../../../messages/en.json';
import { Calendar } from './calendar';
import { calendarSample } from './calendar-sample';
afterEach(cleanup);
// @trace flow=practice.worksheets category=data
it.each([
  [2026, 2, 28, 0],
  [2028, 2, 29, 2],
  [2026, 8, 31, 6],
  [2026, 4, 30, 3],
])('lays out %i month %i', (year, month, count, offset) => {
  const date = { year, month };
  const sheet = calendarSample(date, false);
  expect(new Set(sheet.studies.map((study) => study.label)).size).toBe(count);
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <Calendar date={date} sheet={sheet} example />
    </NextIntlClientProvider>,
  );
  expect(screen.getByText('1').parentElement).toHaveAttribute(
    'transform',
    `translate(${24 + offset * 96} 149)`,
  );
  expect(screen.getByRole('img').querySelectorAll('use')).toHaveLength(count);
});

// @trace flow=practice.worksheets category=functionality
it('embeds the two image sheets once and assigns day 17 to the second sheet', () => {
  const date = { year: 2026, month: 12 };
  const artwork = {
    columns: 4,
    rows: 4,
    images: ['data:image/jpeg;base64,one', 'data:image/jpeg;base64,two'],
  };
  const base = calendarSample(date, false);
  const sheet = {
    ...base,
    studies: base.studies.map(({ label, layers }) => ({ label, layers })),
    artwork,
  };
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <Calendar date={date} sheet={sheet} example={false} />
    </NextIntlClientProvider>,
  );
  const calendar = screen.getByRole('img');
  expect(calendar.querySelectorAll('image')).toHaveLength(2);
  expect(calendar.querySelectorAll('use')).toHaveLength(31);
  expect(calendar.querySelectorAll('use')[16]).toHaveAttribute('href', '#worksheet-image-1');
  expect(calendar.querySelectorAll('use')[16].parentElement).toHaveAttribute(
    'viewBox',
    '0 0 100 100',
  );
});
