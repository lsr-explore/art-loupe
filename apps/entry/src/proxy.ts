import createMiddleware from 'next-intl/middleware';

import { routing } from '@/i18n/routing';

export const proxy = createMiddleware(routing);

export const config = {
  // Anything with a file extension is excluded, not just favicon.ico and *.svg. Next
  // serves robots.txt, sitemap.xml, opengraph-image.png and apple-icon.png from the
  // filesystem, and the narrower matcher sent all of them through locale negotiation —
  // /opengraph-image.png redirected to /en/opengraph-image.png and 404'd, so every
  // social card and iOS touch icon was unreachable.
  matcher: ['/((?!api|_next/static|_next/image|.*\\..*).*)'],
};
