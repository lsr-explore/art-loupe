import { useLocale, useTranslations } from 'next-intl';

import { ArtworkDefs, Illustration } from './artwork';
import { daysInMonth, monthTitle, type CalendarMonth, type Worksheet } from './model';

export const Calendar = ({
  date,
  sheet,
  example,
  showExamples = true,
}: {
  date: CalendarMonth;
  sheet: Worksheet;
  example: boolean;
  showExamples?: boolean;
}) => {
  const locale = useLocale();
  const translate = useTranslations('worksheets');
  const title = monthTitle(date, locale);
  const start = locale === 'es' ? 1 : 0;
  const offset = (new Date(Date.UTC(date.year, date.month - 1, 1)).getUTCDay() + 7 - start) % 7;
  const rows = Math.ceil((offset + daysInMonth(date)) / 7);
  const height = 708 / rows;
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const prompt = sheet.generation?.prompt ?? [];
  const extra = prompt.length * 18;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 720 ${920 + extra}`}
      width="720"
      height={920 + extra}
      role="img"
      aria-label={title + ' · ' + sheet.title}
      fontFamily="Arial, sans-serif"
      fill="#203a3b"
    >
      <title>{title + ' · ' + sheet.title}</title>
      <desc>
        {sheet.studies.map((study, index) => String(index + 1) + '. ' + study.label).join(', ')}
      </desc>
      {showExamples && sheet.artwork && <ArtworkDefs artwork={sheet.artwork} />}
      <rect width="720" height={920 + extra} fill="white" />
      <text x="24" y="38" fontSize="13" letterSpacing="2">
        ART LOUPE / {translate('calendar').toUpperCase()}
      </text>
      <text x="24" y="92" fontFamily="Georgia, serif" fontSize="42">
        {title}
      </text>
      {!prompt.length && (
        <text
          x="696"
          y="91"
          textAnchor="end"
          fontSize={Math.min(20, 420 / sheet.title.length)}
          fill="#87502e"
        >
          {sheet.title}
        </text>
      )}
      {prompt.map((line, index) => (
        <text key={index} x="24" y={121 + index * 18} fontSize="14" fill="#43595b">
          {line}
        </text>
      ))}
      <g transform={`translate(0 ${extra})`}>
        <rect x="24" y="116" width="672" height="33" fill="#e4efeb" />
        {Array.from({ length: 7 }, (_, column) => (
          <text
            key={column}
            x={72 + column * 96}
            y="138"
            fontSize="13"
            fontWeight="bold"
            textAnchor="middle"
          >
            {weekday.format(Date.UTC(2023, 0, 1 + start + column)).toUpperCase()}
          </text>
        ))}
        {Array.from({ length: rows * 7 }, (_, cell) => {
          const index = cell - offset;
          const study = sheet.studies[index];
          const label = study?.label ?? '';
          // Break long prompts at the space closest to the center.
          const middle = label.length / 2;
          const split = Array.from(label.matchAll(/ /g), (match) => match.index).reduce(
            (best, cut) => (Math.abs(cut - middle) < Math.abs(best - middle) ? cut : best),
            0,
          );
          const lines =
            label.length > 12 && split ? [label.slice(0, split), label.slice(split + 1)] : [label];
          // Leave room for the day number and both lines of a long prompt in six-week months.
          const labelHeight = lines.length === 2 ? 36 : 23;
          const size = Math.min(78, height - 18 - labelHeight);
          return (
            <g
              key={cell}
              transform={`translate(${24 + (cell % 7) * 96} ${149 + Math.floor(cell / 7) * height})`}
            >
              <rect
                width="96"
                height={height}
                fill={study ? 'white' : '#f5f7f6'}
                stroke="#b1c3bf"
                strokeWidth=".8"
              />
              {study && (
                <>
                  <text x="7" y="17" fontSize="13" fontWeight="bold" fill="#87502e">
                    {index + 1}
                  </text>
                  {showExamples && (
                    <svg
                      x={48 - size / 2}
                      y={18 + (height - 18 - labelHeight - size) / 2}
                      width={size}
                      height={size}
                      viewBox="0 0 100 100"
                    >
                      {sheet.artwork ? (
                        <Illustration
                          artwork={sheet.artwork}
                          index={study.cell ?? index}
                          mono={example}
                        />
                      ) : (
                        <path
                          d={study.layers[0]}
                          stroke="#203438"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                        />
                      )}
                    </svg>
                  )}
                  {lines.map((line, part) => (
                    <text
                      key={part}
                      x="48"
                      y={height - 10 - (lines.length - part - 1) * 13}
                      textAnchor="middle"
                      fontSize={Math.min(12, 142 / line.length)}
                    >
                      {line}
                    </text>
                  ))}
                </>
              )}
            </g>
          );
        })}
        <text
          x="24"
          y={sheet.generation ? 879 : 889}
          fontSize={Math.min(13, 760 / sheet.tip.length)}
        >
          {sheet.tip}
        </text>
        <text x="696" y={sheet.generation ? 879 : 889} textAnchor="end" fontSize="11">
          {translate(example ? 'sample' : sheet.curated ? 'curated' : 'generated')}
        </text>
        {sheet.generation && (
          <text x="696" y="900" textAnchor="end" fontSize="13">
            {sheet.generation.timestamp}
          </text>
        )}
      </g>
    </svg>
  );
};
