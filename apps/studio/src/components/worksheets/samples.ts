import type { Format, Worksheet } from './model';
import { sampleLabels } from './sample-labels';

export const sample = (format: Format, es: boolean): Worksheet => {
  const calendar = format === 'calendar';
  const titles = {
    sketches: es ? 'Pequeños hallazgos' : 'Little discoveries',
    steps: es ? 'Tesoros del bosque' : 'Woodland finds',
    linework: es ? 'Ritmo y textura' : 'Rhythm & texture',
    calendar: es ? 'Un dibujo al día' : 'A sketch a day',
  };
  return {
    title: titles[format],
    tip:
      format === 'linework'
        ? es
          ? 'Relaja la mano y mantén la misma distancia entre trazos.'
          : 'Relax your grip and keep the space between strokes even.'
        : es
          ? 'Empieza por la silueta. Reserva los trazos más oscuros para el final.'
          : 'Start with the silhouette. Save your darkest marks for last.',
    studies: sampleLabels[format].map((pair) => ({ label: pair[es ? 1 : 0], layers: [] })),
    artwork: {
      columns: calendar ? 4 : format === 'linework' ? 2 : 3,
      rows: calendar ? 4 : 3,
      images: Array.from(
        { length: calendar ? 2 : 1 },
        (_, index) => `/worksheets/${format}-${index}.jpg`,
      ),
    },
  };
};
