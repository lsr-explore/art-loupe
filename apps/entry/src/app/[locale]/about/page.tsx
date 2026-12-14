import { getTranslations } from 'next-intl/server';

export const generateMetadata = async () => {
  const translate = await getTranslations('about.overview');
  return { title: translate('title') };
};

export default async function OverviewPage() {
  const translate = await getTranslations('about.overview');
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">{translate('title')}</h1>
      <p>{translate('intro')}</p>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{translate('practiceTitle')}</h2>
        <p>{translate('practice')}</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{translate('guidanceTitle')}</h2>
        <p>{translate('guidance')}</p>
      </section>
    </>
  );
}
