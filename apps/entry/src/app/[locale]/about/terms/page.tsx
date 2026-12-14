import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';

export const generateMetadata = async () => {
  const translate = await getTranslations('about.terms');
  return { title: translate('title') };
};

const sections = [
  'access',
  'conduct',
  'ai',
  'rights',
  'privacy',
  'availability',
  'changes',
  'contact',
] as const;

export default async function TermsPage() {
  const translate = await getTranslations('about.terms');
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">{translate('title')}</h1>
      <p className="text-sm text-muted-foreground">{translate('effective')}</p>
      <p>{translate('intro')}</p>
      {sections.map((section) => (
        <section key={section} className="space-y-2">
          <h2 className="text-xl font-semibold">{translate(`${section}Title`)}</h2>
          <p>
            {section === 'privacy'
              ? translate.rich('privacy', {
                  link: (text) => (
                    <Link className="underline underline-offset-4" href="/about/privacy">
                      {text}
                    </Link>
                  ),
                })
              : translate(section)}
          </p>
        </section>
      ))}
    </>
  );
}
