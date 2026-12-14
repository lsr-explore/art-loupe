import { LoginCard } from '@artloupe/fascia/components/blocks/login-card';
import { getLocale, getTranslations } from 'next-intl/server';

import { LoginBackdrop } from '@/components/auth/login-backdrop';
import { LoginSection } from '@/components/auth/login-section';
import { env } from '@/env';

const LandingPage = async () => {
  const tl = await getTranslations('landing');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const entryOrigin = env.NEXT_PUBLIC_ENTRY_URL ?? 'http://localhost:3003';

  return (
    <LoginCard
      orgName={tc('orgName')}
      appName={tc('appName')}
      title={tc('logIn')}
      description={tl('description')}
      backdrop={<LoginBackdrop />}
    >
      <LoginSection locale={locale} />
      <a
        href={`/${locale}/demo`}
        className="block rounded-lg border py-3 text-center text-sm font-medium hover:bg-muted"
      >
        {tl('demo')}
      </a>
      <p className="text-center text-sm text-muted-foreground">
        {tl.rich('agreement', {
          terms: (text) => (
            <a
              className="underline underline-offset-4 hover:text-foreground"
              href={`${entryOrigin}/${locale}/about/terms`}
            >
              {text}
            </a>
          ),
        })}
      </p>
    </LoginCard>
  );
};

export default LandingPage;
