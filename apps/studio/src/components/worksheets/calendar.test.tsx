import { readFileSync } from 'node:fs';
import { URL } from 'node:url';

import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, it } from 'vitest';

import messages from '../../../messages/en.json';
import { Calendar } from './calendar';
import prompts from './calendar-prompts.json';
import { calendarSample, calendarMonths } from './calendar-sample';
import { daysInMonth } from './model';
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
  const sheet = calendarSample(date, false);
  expect(sheet.artwork?.images).toEqual([
    '/worksheets/calendar/2026-12-1.jpg',
    '/worksheets/calendar/2026-12-2.jpg',
  ]);
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <Calendar date={date} sheet={sheet} example />
    </NextIntlClientProvider>,
  );
  const calendar = screen.getByRole('img');
  expect(calendar.querySelectorAll('image')).toHaveLength(2);
  expect(calendar.querySelectorAll('use')).toHaveLength(31);
  expect(calendar.querySelectorAll('use')[16]).toHaveAttribute('href', '#worksheet-image-1');
  expect(calendar).toHaveTextContent('Ice skater');
  expect(calendar).not.toHaveTextContent('Santa');
});

// @trace flow=practice.worksheets category=data
it('pairs every date with distinct artwork and bilingual prompts across the full collection', () => {
  const all = Object.values(prompts).flat();
  expect(all).toHaveLength(396);
  for (const column of [0, 1]) {
    expect(new Set(all.map((row) => row[column])).size).toBe(all.length);
  }
  for (const date of calendarMonths) {
    const key = date.year + '-' + String(date.month).padStart(2, '0');
    const days = prompts[key as keyof typeof prompts];
    expect(days).toHaveLength(daysInMonth(date));
    expect(days.filter((row) => row[2] === 'person').length).toBeGreaterThanOrEqual(5);
    for (const category of ['building', 'food', 'sport']) {
      expect(days.some((row) => row[2] === category)).toBe(true);
    }
    const sheet = calendarSample(date, false);
    expect(sheet.artwork?.images).toHaveLength(2);
    expect(sheet.artwork?.edges).toHaveLength(2);
    for (const image of sheet.artwork?.images ?? []) {
      const jpeg = readFileSync(new URL('../../../public' + image, import.meta.url));
      expect(jpeg.readUInt16BE(0)).toBe(0xffd8);
    }
    for (const grid of sheet.artwork?.edges ?? []) {
      for (const axis of [grid.horizontal, grid.vertical]) {
        expect(axis).toHaveLength(5);
        expect(axis[0]).toBe(0);
        expect(axis[4]).toBe(400);
        expect(axis.every((value, index) => Math.abs(value - index * 100) < 20)).toBe(true);
      }
    }
    expect(sheet.studies.map((item) => item.label)).toEqual(days.map((row) => row[0]));
    expect(calendarSample(date, true).studies.map((item) => item.label)).toEqual(
      days.map((row) => row[1]),
    );
  }
});
