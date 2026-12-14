import { daysInMonth, type CalendarMonth, type Worksheet } from './model';
import { sample } from './samples';

export const calendarSample = (date: CalendarMonth, es: boolean): Worksheet => {
  const calendar = sample('calendar', es);
  // A stride of seven visits all 31 motifs once. Move the art with its label.
  return {
    ...calendar,
    studies: Array.from({ length: daysInMonth(date) }, (_, day) => {
      const cell = (day * 7 + date.month * 5 + 2) % calendar.studies.length;
      return { ...calendar.studies[cell], cell };
    }),
  };
};
