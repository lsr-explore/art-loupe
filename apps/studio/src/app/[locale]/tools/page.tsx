import { getTranslations } from 'next-intl/server';

import { ToolCatalog } from '@/components/project/tool-catalog';
const ToolsPage = async () => {
  const studio = await getTranslations('studio');
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-7 px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-3xl font-semibold">{studio('tools')}</h1>
        <p className="mt-2 text-muted-foreground">{studio('browse')}</p>
      </header>
      <ToolCatalog />
    </div>
  );
};
export default ToolsPage;
