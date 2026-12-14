import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';

const linkClass =
  'inline-flex min-h-11 items-center rounded-sm font-medium underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export default async function AboutLayout({ children }: { children: React.ReactNode }) {
  const translate = await getTranslations();
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <p
        role="note"
        className="mb-4 rounded-md border-l-4 border-primary bg-muted px-4 py-3 text-sm font-medium text-foreground"
      >
        {translate('about.constructionNotice')}
      </p>
      <nav
        aria-label={translate('entry.about')}
        className="mb-8 flex flex-wrap gap-x-6 border-b pb-2 text-sm"
      >
        <Link className={linkClass} href="/about">
          {translate('entry.about')}
        </Link>
        <Link className={linkClass} href="/about/accessibility">
          {translate('footer.accessibility')}
        </Link>
        <Link className={linkClass} href="/about/privacy">
          {translate('footer.privacy')}
        </Link>
        <Link className={linkClass} href="/about/terms">
          {translate('footer.terms')}
        </Link>
      </nav>
      <article className="space-y-5 leading-7">{children}</article>
    </div>
  );
}
