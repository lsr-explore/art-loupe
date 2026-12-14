import type { Format, Worksheet } from './model';

const studies = [
  [
    'M50 79 Q3 45 50 7 Q97 45 50 79Z',
    'M50 94V24 M50 50L35 34 M50 63L30 46 M50 50L65 34 M50 63L70 46',
    'M50 39L42 30 M50 39L58 30 M50 72L36 60 M50 72L64 60',
  ],
  [
    'M26 38 Q22 10 50 9 Q78 10 74 38 Q78 56 50 87 Q22 56 26 38Z',
    'M26 38Q50 27 74 38 M50 33Q47 17 59 10 M50 33Q51 18 41 10',
    'M34 47L38 51 M46 45L50 49 M58 45L62 49 M42 58L46 62 M54 57L58 61 M48 70L51 73',
  ],
  [
    'M10 50 Q50 -24 90 50 Q50 67 10 50Z',
    'M10 50Q50 33 90 50 M42 55 Q43 71 34 85 Q50 96 66 85 Q57 71 58 55',
    'M24 49L31 53 M36 46L39 55 M48 45V55 M60 46L58 55 M72 48L66 54 M47 60L43 81 M51 64L50 74 M33 31Q38 24 45 22',
  ],
];
const extras = [
  'M50 88V36 M50 36C5 9 2 63 50 36C95 9 98 63 50 36C23 79 77 79 50 36C23 -4 77 -4 50 36 M50 81Q21 81 18 64Q45 64 50 81Z',
  'M43 18L29 79Q50 97 71 79L57 18Z M43 18Q50 5 57 18 M37 42H63 M33 62H67 M42 42V62 M53 42V62 M28 84H72',
  'M14 47Q36 20 78 47Q36 74 14 47Z M78 47L92 32V62Z M34 37Q44 47 34 57 M26 44H28 M47 37L56 28L63 40',
  'M13 62Q10 31 42 30H75V62Q44 86 13 62Z M75 39C99 22 98 64 75 56 M17 42H75 M26 52Q31 65 43 65',
  'M50 88Q10 66 15 32L33 46L50 16L67 46L85 32Q90 66 50 88Z M15 32Q55 52 50 88 M85 32Q43 52 50 88',
  'M13 63Q36 13 84 19Q88 65 45 82Z M13 63L84 19 M28 54L46 81 M45 43L62 74 M62 32L76 58',
];
const lines = [
  'M10 88L50 12 M40 88L80 12',
  'M5 50 Q27 5 50 50T95 50 M5 70Q27 25 50 70T95 70',
  'M10 20L80 90 M30 10L95 75 M10 75L75 10 M25 90L95 20',
  'M5 75Q50 0 95 75 M22 75Q50 30 78 75',
  'M5 80L28 20L50 80L72 20L95 80',
  'M50 90C-10 43 65 -10 83 36S28 88 34 46Q41 23 58 44',
];
export const sample = (format: Format, es: boolean): Worksheet => {
  const labels = es
    ? ['Hoja', 'Bellota', 'Seta', 'Flor', 'Faro', 'Pez', 'Taza', 'Tulipán', 'Concha']
    : ['Leaf', 'Acorn', 'Mushroom', 'Flower', 'Lighthouse', 'Fish', 'Cup', 'Tulip', 'Shell'];
  if (format === 'linework') {
    const names = es
      ? ['Rayado', 'Ondas', 'Tramado', 'Arcos', 'Zigzag', 'Espirales']
      : ['Hatching', 'Ripples', 'Crosshatching', 'Arches', 'Zigzags', 'Spirals'];
    return {
      title: es ? 'Ritmo y textura' : 'Rhythm & texture',
      tip: es
        ? 'Relaja la mano y mantén la misma distancia entre trazos.'
        : 'Relax your grip and keep the space between strokes even.',
      studies: lines.map((path, index) => ({ label: names[index], layers: [path] })),
    };
  }
  const steps = format === 'steps';
  return {
    title: steps
      ? es
        ? 'Tesoros del bosque'
        : 'Woodland finds'
      : es
        ? 'Pequeños hallazgos'
        : 'Little discoveries',
    tip: es
      ? 'Empieza por la silueta. Reserva los trazos más oscuros para el final.'
      : 'Start with the silhouette. Save your darkest marks for last.',
    studies: (steps
      ? studies
      : [...studies.map((paths) => [paths.join(' ')]), ...extras.map((path) => [path])]
    ).map((layers, index) => ({ layers, label: labels[index] })),
  };
};
