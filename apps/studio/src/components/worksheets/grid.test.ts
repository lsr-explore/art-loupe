import { expect, it } from 'vitest';

import { boundaries } from './grid';

// @trace flow=practice.worksheets category=functionality
it('moves cuts out of strokes while preserving clean grid edges', () => {
  const ink = new Uint32Array(400);
  ink.fill(20, 93, 103);
  ink.fill(40, 270, 330);
  expect(boundaries(ink)).toEqual([0, 103, 200, 300, 400]);
});
