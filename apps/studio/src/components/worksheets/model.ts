export const formats = ['sketches', 'linework', 'steps', 'calendar'] as const;
export type Format = (typeof formats)[number];
export interface Artwork {
  edges?: { vertical: number[]; horizontal: number[] }[];
  columns: number;
  rows: number;
  images: string[];
}
export interface Worksheet {
  generation?: { prompt: string[]; timestamp: string };
  artwork?: Artwork;
  curated?: boolean;
  title: string;
  tip: string;
  studies: { label: string; cell?: number; layers: string[] }[];
}

// Month numbers match the picker and API (January = 1).
export interface CalendarMonth {
  year: number;
  month: number;
}
export const daysInMonth = ({ year, month }: CalendarMonth) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();
export const monthTitle = (
  { year, month }: CalendarMonth,
  locale: string,
  width: 'long' | 'short' = 'long',
) =>
  new Intl.DateTimeFormat(locale, { month: width, year: 'numeric', timeZone: 'UTC' }).format(
    Date.UTC(year, month - 1, 1),
  );
