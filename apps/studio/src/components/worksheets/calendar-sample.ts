import boundaries from './calendar-boundaries.json';
import prompts from './calendar-prompts.json';
import { daysInMonth, type CalendarMonth, type Worksheet } from './model';
import { sample } from './samples';

export const calendarMonths = Object.keys(prompts)
  .sort()
  .map((key) => {
    const [year, month] = key.split('-').map(Number);
    return { year, month };
  });

export const calendarSample = (date: CalendarMonth, es: boolean): Worksheet => {
  const calendar = sample('calendar', es);
  const key = date.year + '-' + String(date.month).padStart(2, '0');
  if (Object.hasOwn(prompts, key)) {
    const month = key as keyof typeof prompts;
    return {
      ...calendar,
      studies: prompts[month].map(([english, spanish]) => ({
        label: es ? spanish : english,
        layers: [],
      })),
      artwork: {
        columns: 4,
        rows: 4,
        images: [1, 2].map((page) => `/worksheets/calendar/${month}-${page}.jpg`),
        // Scan the gutters once during preparation, so the SVG can crop the same way offline.
        edges: boundaries[month],
      },
    };
  }
  // Keep a generic sheet for dates outside the illustrated collection.
  return {
    ...calendar,
    studies: Array.from({ length: daysInMonth(date) }, (_, day) => {
      const cell = (day * 7 + date.month * 5 + 2) % calendar.studies.length;
      return { ...calendar.studies[cell], cell };
    }),
  };
};
