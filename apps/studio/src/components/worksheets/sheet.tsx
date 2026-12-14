import { useTranslations } from 'next-intl';

import { ArtworkDefs, Illustration } from './artwork';
import type { Format, Worksheet } from './model';

export const Sheet = ({
  sheet,
  format,
  boxes,
  color,
  example,
}: {
  sheet: Worksheet;
  format: Format;
  boxes: boolean;
  color: boolean;
  example: boolean;
}) => {
  const translate = useTranslations('worksheets');
  const { artwork } = sheet;
  const steps = format === 'steps';
  const lines = format === 'linework';
  const prompt = sheet.generation?.prompt ?? [];
  const extra = prompt.length * 18;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 720 ${920 + extra}`}
      width="720"
      height={920 + extra}
      role="img"
      aria-label={sheet.title}
      fontFamily="Arial, sans-serif"
      fill="#222e32"
    >
      <title>{sheet.title}</title>
      {artwork && <ArtworkDefs artwork={artwork} />}
      <rect width="720" height={920 + extra} fill="white" />
      <text x="36" y="46" fontSize="14" letterSpacing="2">
        ART LOUPE / {translate(format).toUpperCase()}
      </text>
      <text
        x="36"
        y="101"
        fontFamily="Georgia, serif"
        fontSize={Math.min(43, 1020 / sheet.title.length)}
      >
        {sheet.title}
      </text>
      <text x="36" y="135" fontSize={Math.min(17, 1100 / sheet.tip.length)}>
        {sheet.tip}
      </text>
      {prompt.map((line, index) => (
        <text key={index} x="36" y={156 + index * 18} fontSize="14" fill="#43595b">
          {line}
        </text>
      ))}
      <g transform={`translate(0 ${extra})`}>
        <path d="M36 158H684 M36 854H684" stroke="#abb6bb" />
        {steps &&
          [
            translate('shape'),
            translate('form'),
            color ? translate('color') : translate('detail'),
          ].map((item, index) => (
            <text key={item} x={144 + index * 216} y="192" fontSize="16" textAnchor="middle">
              {index + 1}. {item}
            </text>
          ))}
        {sheet.studies.map(({ label, layers }, index) => {
          if (lines)
            return (
              <g key={index} transform={`translate(36 ${170 + index * 113})`}>
                <text y="16" fontSize="16">
                  {label}
                </text>
                {artwork
                  ? Array.from({ length: boxes ? 3 : 6 }, (_, part) => (
                      <g key={part} transform={`translate(${part * 106 + 8} 18) scale(.92)`}>
                        <Illustration artwork={artwork} index={index} />
                      </g>
                    ))
                  : Array.from({ length: boxes ? 10 : 20 }, (_, part) => (
                      <path
                        key={part}
                        transform={`translate(${(part % (boxes ? 5 : 10)) * 64 + 10} ${22 + Math.floor(part / (boxes ? 5 : 10)) * 40}) scale(.42)`}
                        d={layers[0]}
                        fill="none"
                        stroke="#222e32"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    ))}
                {boxes && (
                  <rect
                    x="332"
                    y="12"
                    width="316"
                    height="91"
                    fill="none"
                    stroke="#a1a9ad"
                    rx="4"
                  />
                )}
              </g>
            );
          return (
            <g
              key={index}
              transform={`translate(${36 + (steps ? 0 : index % 3) * 216} ${steps ? 204 + index * 215 : 179 + Math.floor(index / 3) * 224})`}
            >
              {Array.from({ length: steps ? 3 : 1 }, (_, stage) => (
                <g
                  key={stage}
                  transform={`translate(${24 + stage * 216} 0) scale(1.68)`}
                  stroke="#222e32"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.45"
                  fill="none"
                >
                  {artwork ? (
                    <Illustration
                      artwork={artwork}
                      index={steps ? index * 3 + stage : index}
                      mono={steps && !color && stage === 2}
                    />
                  ) : (
                    layers
                      .slice(0, stage + 1)
                      .map((path, part) => (
                        <path
                          key={part}
                          d={path}
                          fill={
                            color && stage === 2 && part === 0
                              ? ['#a9cfb3', '#efc18e', '#f19a89'][index]
                              : 'none'
                          }
                        />
                      ))
                  )}
                  {stage > 0 && <path d="M-20 50H-8L-12 46 M-8 50L-12 54" stroke="#86979c" />}
                </g>
              ))}
              <text
                x={steps ? 324 : 108}
                y="192"
                fontSize={Math.min(17, 295 / label.length)}
                textAnchor="middle"
              >
                {label}
              </text>
            </g>
          );
        })}
        <text x="36" y="888" fontSize="14">
          {translate(example ? 'sample' : 'generated')}
        </text>
        {sheet.generation && (
          <text x="684" y="888" textAnchor="end" fontSize="13">
            {sheet.generation.timestamp}
          </text>
        )}
      </g>
    </svg>
  );
};
