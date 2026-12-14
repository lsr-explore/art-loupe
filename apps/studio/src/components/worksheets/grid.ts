import type { Artwork } from './model';

// Generated gutters can drift a few pixels. Prefer the nearest white line
// within 10% of a cell, keeping the nominal boundary when ink is continuous.
export const boundaries = (ink: Uint32Array) => {
  const edges = [0];
  for (let center = 100; center < ink.length; center += 100) {
    let best = center;
    for (let distance = 1; distance <= 10; distance++) {
      for (const position of [center - distance, center + distance]) {
        if (ink[position] < ink[best]) best = position;
      }
    }
    edges.push(best);
  }
  return [...edges, ink.length];
};

export const locateDrawings = async ({ images, columns, rows }: Artwork) =>
  Promise.all(
    images.map(async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement('canvas');
      const width = (canvas.width = columns * 100);
      const height = (canvas.height = rows * 100);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas unavailable');
      context.drawImage(image, 0, 0, width, height);
      const { data } = context.getImageData(0, 0, width, height);
      const vertical = new Uint32Array(width);
      const horizontal = new Uint32Array(height);
      for (let pixel = 0; pixel < width * height; pixel++) {
        const offset = pixel * 4;
        if (Math.min(data[offset], data[offset + 1], data[offset + 2]) < 235) {
          vertical[pixel % width]++;
          horizontal[Math.floor(pixel / width)]++;
        }
      }
      return { vertical: boundaries(vertical), horizontal: boundaries(horizontal) };
    }),
  );
