import { daysInMonth, type CalendarMonth, type Worksheet } from './model';
import { sample } from './samples';

const motifs = [
  [
    'Striped mitten',
    'Manopla a rayas',
    'M29 77V25C29 2 73 2 73 25V47C92 22 99 52 72 70V77Z M27 77H75V90H27Z M30 36H72 M30 46H72 M30 56H65',
  ],
  ['Pine tree', 'Pino', 'M50 7L27 37H37L18 61H31L11 80H89L69 61H82L63 37H73Z M45 81V93H55V81'],
  [
    'Wax candle',
    'Vela encendida',
    'M26 39H74V90H26Z M50 39V30C32 26 51 14 53 5Q73 33 50 30 M26 45Q38 40 38 56T50 51T62 47T74 44',
  ],
  [
    'Snowflake',
    'Copo de nieve',
    'M50 6V94 M12 28L88 72 M12 72L88 28 M36 15L50 27L64 15 M36 85L50 73L64 85 M13 45L30 38L28 21 M72 21L70 38L87 45 M13 55L30 62L28 79 M72 79L70 62L87 55',
  ],
  [
    'Tiny cottage',
    'Casita',
    'M9 45L50 10L91 45Z M19 45V87H81V45 M30 87V57H48V87 M58 57H72V71H58Z M65 57V71 M58 64H72',
  ],
  [
    'Paper boat',
    'Barco de papel',
    'M8 58H92L72 81H28Z M20 58L49 16L78 58 M49 16L36 58 M8 89Q18 82 28 89T48 89T68 89T88 89',
  ],
  [
    'Crescent moon',
    'Luna creciente',
    'M72 9A43 43 0 1 0 89 73A39 39 0 0 1 72 9Z M78 22V44 M67 33H89 M72 27L84 39 M72 39L84 27',
  ],
  [
    'Ribbon bow',
    'Lazo',
    'M42 42Q-3 -1 12 61Q17 72 42 55 M58 42Q103 -1 88 61Q83 72 58 55 M42 41H58V57H42Z M43 57L25 88L37 83L44 91L49 57 M56 57L74 88L62 83L55 91L51 57 M42 48L27 43 M58 48L73 43',
  ],
  [
    'Tea kettle',
    'Tetera',
    'M25 40Q10 63 31 80H73Q88 60 72 40Z M30 40Q50 18 68 40 M50 30V24 M25 45Q8 45 9 28H18L28 40 M76 45C98 28 99 65 79 68 M27 36C15 2 84 2 72 36',
  ],
  [
    'Wool hat',
    'Gorro de lana',
    'M15 70Q18 22 50 22T85 70 M11 70H89V87H11Z M41 14A9 9 0 1 0 59 14A9 9 0 1 0 41 14 M28 70Q31 25 49 22 M72 70Q69 25 51 22 M50 22V70',
  ],
  [
    'Open book',
    'Libro abierto',
    'M50 26Q30 12 7 20V78Q30 70 50 84Q70 70 93 78V20Q70 12 50 26V84 M16 35Q28 31 42 39 M16 47Q28 43 42 51 M58 39Q72 31 84 35 M58 51Q72 43 84 47',
  ],
  [
    'Flying kite',
    'Cometa',
    'M50 6L83 30L50 70L17 30Z M17 30H83 M50 6V70Q42 84 67 83T80 95 M55 82L49 76V88Z',
  ],
  [
    'Sleepy cat',
    'Gato dormido',
    'M16 47L18 12L39 30Q50 27 61 30L82 12L84 47C106 100 -6 100 16 47Z M25 51Q32 60 39 51 M61 51Q68 60 75 51 M46 62H54L50 67Z M32 65L6 60 M32 70L6 74 M68 65L94 60 M68 70L94 74',
  ],
  [
    'Rain cloud',
    'Nube de lluvia',
    'M25 59C0 57 5 28 26 32C30 3 70 6 73 32C96 25 104 59 75 59Z M28 68L21 82 M48 68L40 89 M68 68L61 82',
  ],
  [
    'Two cherries',
    'Dos cerezas',
    'M32 57Q50 41 56 10Q56 40 71 55 M56 10Q80 6 89 30Q61 32 56 10 M12 71A18 18 0 1 0 48 71A18 18 0 1 0 12 71 M53 70A18 18 0 1 0 89 70A18 18 0 1 0 53 70',
  ],
  [
    'Old key',
    'Llave antigua',
    'M14 30A17 17 0 1 0 48 30A17 17 0 1 0 14 30 M42 43L82 83L91 74L83 66L76 73 M66 67L73 60 M25 26A4 4 0 1 0 33 26A4 4 0 1 0 25 26',
  ],
  [
    'Snail shell',
    'Caracol',
    'M9 70C8 3 78 14 67 59C59 85 18 73 25 47C32 27 60 41 48 56Q42 61 39 52 M10 70Q6 84 33 83H72Q92 83 89 52Q76 40 69 59 M76 48L72 29 M84 48L92 31',
  ],
  [
    'Lucky star',
    'Estrella',
    'M50 6L62 36L94 39L69 60L77 92L50 74L23 92L31 60L6 39L38 36Z M50 6V51L77 92 M6 39L50 51L94 39 M23 92L50 51',
  ],
  [
    'Camera',
    'Cámara',
    'M8 32H33L39 20H61L67 32H92V81H8Z M30 55A20 20 0 1 0 70 55A20 20 0 1 0 30 55 M38 54Q38 45 49 44 M76 42H83',
  ],
  [
    'Spotted pear',
    'Pera con pecas',
    'M50 25C31 25 37 39 20 57C-3 104 103 104 80 57C63 39 69 25 50 25Z M50 25Q47 15 41 6 M50 23Q54 8 76 9Q71 24 50 23 M30 64H31 M35 70H36 M42 63H43',
  ],
  [
    'Winter scarf',
    'Bufanda',
    'M25 10H48V83H25Z M48 10L84 70L65 81L48 52 M25 29H48 M25 39H48 M25 64H48 M25 74H48 M29 83V92 M36 83V92 M44 83V92 M56 66L75 55 M61 74L80 63',
  ],
  [
    'Wrapped gift',
    'Regalo',
    'M10 34H90V48H10Z M15 48V88H85V48 M43 34V88 M57 34V88 M50 34C0 31 30 -12 50 34C100 31 70 -12 50 34Z',
  ],
];
export const calendarSample = (date: CalendarMonth, es: boolean): Worksheet => {
  const sketches = sample('sketches', es);
  const all = [
    ...motifs.map(([english, spanish, path]) => ({
      label: es ? spanish : english,
      layers: [path],
    })),
    ...sketches.studies,
  ];
  // A stride of seven visits all 31 motifs once and mixes the two sets.
  return {
    ...sketches,
    title: es ? 'Un dibujo al día' : 'A sketch a day',
    studies: Array.from(
      { length: daysInMonth(date) },
      (_, index) => all[(index * 7 + date.month * 5 + 2) % all.length],
    ),
  };
};
