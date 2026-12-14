import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

// @trace flow=platform.shell category=functionality
describe('Entry discovery URLs', () => {
  it.each([
    [undefined, 'http://localhost:3003'],
    ['https://entry.example.org', 'https://entry.example.org'],
  ])(
    'keeps robots and sitemap on the same origin with NEXT_PUBLIC_APP_URL=%s',
    async (configured, origin) => {
      vi.stubEnv('NEXT_PUBLIC_APP_URL', configured);
      const { default: robots } = await import('./robots');
      const { default: sitemap } = await import('./sitemap');
      expect(robots().sitemap).toBe(`${origin}/sitemap.xml`);
      expect(sitemap().map(({ url }) => url)).toEqual([origin]);
    },
  );
});
