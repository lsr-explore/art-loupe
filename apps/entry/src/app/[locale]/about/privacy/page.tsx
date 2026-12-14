import { getTranslations } from 'next-intl/server';

export const generateMetadata = async () => {
  const translate = await getTranslations('about.privacy');
  return { title: translate('title') };
};

export default async function PrivacyPage() {
  const translate = await getTranslations('about.privacy');
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">{translate('title')}</h1>
      <p>{translate('intro')}</p>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{translate('projectsTitle')}</h2>
        <p>{translate('projects')}</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{translate('diceTitle')}</h2>
        <p>{translate('diceStorage')}</p>
        <p>{translate('diceAI')}</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{translate('providersTitle')}</h2>
        <p>{translate('providers')}</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{translate('tracingTitle')}</h2>
        <p>{translate('tracing')}</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{translate('cookiesTitle')}</h2>
        <p>{translate('cookies')}</p>
      </section>
    </>
  );
}
