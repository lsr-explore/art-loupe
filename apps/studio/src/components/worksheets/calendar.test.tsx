import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, it } from 'vitest';

import messages from '../../../messages/en.json';
import { Calendar } from './calendar';
import { calendarSample } from './calendar-sample';
afterEach(cleanup);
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
  expect(screen.getByRole('img').querySelectorAll('path')).toHaveLength(count);
});
