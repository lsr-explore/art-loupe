import { z } from 'zod/v4';

const faces = z.array(z.string().trim().min(1).max(18)).length(6);
export const diceSchema = z.strictObject({
  subject: faces,
  place: faces,
  light: faces,
  medium: faces,
  palette: faces,
  twist: faces,
});
export const namedSet = z.strictObject({
  name: z.string().trim().min(1).max(40),
  dice: diceSchema,
});
export type NamedSet = z.infer<typeof namedSet>;
export const limit = 10;
const library = z.array(namedSet).max(limit);

export const readLibrary = (key: string) => {
  try {
    const raw = localStorage.getItem(key);
    return { sets: raw ? library.parse(JSON.parse(raw)) : [], failed: false };
  } catch {
    return { sets: [], failed: true };
  }
};
