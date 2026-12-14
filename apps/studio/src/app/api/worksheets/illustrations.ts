import { z } from 'zod/v4';

import type { Format } from '@/components/worksheets/model';

import { practiceGuidance } from './content-guidance';
import { finishBatch, type PracticeMeter } from './metering';

export class ProviderError extends Error {
  constructor(readonly status: number) {
    super('Worksheet generation failed');
  }
}

const imageResponse = z.object({
  data: z.array(z.object({ b64_json: z.string().max(2400000).base64() })).length(1),
});

// Only worksheet prompts reach this endpoint. Never pass uploads, project data or agent output.
export const illustrateWorksheet = async (
  meter: PracticeMeter,
  apiKey: string,
  signal: AbortSignal,
  format: Format,
  labels: string[],
  theme: string,
) => {
  const calendar = format === 'calendar';
  const steps = format === 'steps';
  const lines = format === 'linework';
  const columns = calendar ? 4 : lines ? 2 : 3;
  const rows = calendar ? 4 : 3;
  const perPage = columns * rows;
  const entries = steps
    ? labels.flatMap((name) => [
        name + ' simple construction shapes',
        name + ' outline',
        name + ' finished in color',
      ])
    : labels;
  const pages = Array.from({ length: Math.ceil(entries.length / perPage) }, (_, index) =>
    entries.slice(index * perPage, (index + 1) * perPage),
  );
  const images = await finishBatch(
    pages.map(async (page) => {
      const layout = Array.from({ length: rows }, (_, row) =>
        Array.from(
          { length: columns },
          (_, column) => page[row * columns + column] ?? 'EMPTY WHITE SPACE',
        ).join(' | '),
      ).join('\n');
      const prompt = `Produce a perfectly aligned sprite sheet of practice drawings on pure white paper. EXACTLY ${columns} equal columns by ${rows} equal rows. The full canvas is divided into invisible equal square cells with no outer margin. Each drawing is centered in its cell with a generous white margin on all sides, fills about 72% of the cell and never crosses its boundaries. Draw each listed item ONCE, in the exact row order below. A vertical bar separates items. Never draw the bars, grid, frames, text, numbers, captions, paper edges or shadows. Leave EMPTY WHITE SPACE cells blank.
Use elegant hand-drawn, clear black pen outlines with varied line weight, distinctive details and a few fine hatch marks, easy for a beginner to copy. No background or scenery.
${steps ? 'Each row is a tutorial showing the SAME object at the same angle and scale. Column one only basic construction shapes. Column two clean black ink outline. Column three full detail with subtle watercolor washes.' : lines ? 'Each cell is a distinct square swatch of repeated pen strokes demonstrating the specified technique. Monochrome.' : 'Black ink only. Distinct silhouettes, accurate anatomy and varied poses.'}
${practiceGuidance}
Theme: ${JSON.stringify(theme)}.
Rows, top to bottom:
${layout}`;
      const { response: res, raw } = await meter.call('worksheet-image', (model) =>
        fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST',
          cache: 'no-store',
          redirect: 'error',
          signal,
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            prompt,
            n: 1,
            size: lines ? '1024x1536' : '1024x1024',
            quality: 'medium',
            output_format: 'jpeg',
          }),
        }),
      );
      if (!res.ok) throw new ProviderError(res.status);
      const { data } = imageResponse.parse(raw);
      const encoded = data[0].b64_json;
      const bytes = Buffer.from(encoded, 'base64');
      if (
        bytes.length < 4 ||
        bytes.readUInt16BE(0) !== 0xffd8 ||
        bytes.readUInt16BE(bytes.length - 2) !== 0xffd9
      )
        throw new Error('Invalid worksheet image');
      return 'data:image/jpeg;base64,' + encoded;
    }),
  );
  return { columns, rows, images };
};
