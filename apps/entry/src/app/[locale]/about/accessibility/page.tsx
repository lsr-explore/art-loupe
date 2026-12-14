import { getTranslations } from 'next-intl/server';

export const generateMetadata = async () => {
  const translate = await getTranslations('about.accessibility');
  return { title: translate('title') };
};

export default async function AccessibilityPage() {
  const translate = await getTranslations('about.accessibility');
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">{translate('title')}</h1>
      <p>{translate('intro')}</p>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{translate('keyboardTitle')}</h2>
        <p>{translate('keyboard')}</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{translate('visualTitle')}</h2>
        <p>{translate('visual')}</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{translate('reportTitle')}</h2>
        <p>{translate('report')}</p>
      </section>
    </>
  );
}
