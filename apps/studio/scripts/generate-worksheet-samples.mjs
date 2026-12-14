// Run with node --env-file=.env.local --experimental-transform-types
// scripts/generate-worksheet-samples.mjs [format] from apps/studio.
import { readFile, writeFile } from 'node:fs/promises';

import { illustrateWorksheet } from '../src/app/api/worksheets/illustrations.ts';
import { sampleLabels } from '../src/components/worksheets/sample-labels.ts';

const key =
  process.env.OPENAI_API_KEY || (await readFile(process.env.OPENAI_API_KEY_FILE, 'utf8')).trim();
await Promise.all(
  Object.entries(sampleLabels)
    .filter(([format]) => !process.argv[2] || process.argv[2] === format)
    .map(async ([format, labels]) => {
      const { images } = await illustrateWorksheet(
        key,
        AbortSignal.timeout(235000),
        format,
        labels.map((pair) => pair[0]),
        '',
      );
      for (const [index, image] of images.entries()) {
        const path = 'public/worksheets/' + format + '-' + index + '.jpg';
        await writeFile(path, Buffer.from(image.split(',')[1], 'base64'));
        console.log(path);
      }
    }),
);
