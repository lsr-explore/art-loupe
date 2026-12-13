import { notFound } from 'next/navigation';
import { z } from 'zod';

import { redirect } from '@/i18n/navigation';
import { tools } from '@/lib/projects/workspace';

const StudyPage = async ({
  params,
}: {
  params: Promise<{ id: string; locale: string; tool: string }>;
}) => {
  const { id, locale, tool } = await params;
  if (!tools.some((candidate) => candidate === tool) || !z.uuid().safeParse(id).success) {
    notFound();
  }

  return redirect({ href: `/projects/${id}?tool=${tool}`, locale });
};

export default StudyPage;
