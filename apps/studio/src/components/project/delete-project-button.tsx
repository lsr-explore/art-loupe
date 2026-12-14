'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useRouter } from '@/i18n/navigation';
import { PROJECTS_ENDPOINT } from '@/lib/api/project-contract';

export const DeleteProjectButton = ({ projectId, title }: { projectId: string; title: string }) => {
  const translate = useTranslations('home');
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'deleting' | 'failed'>('idle');

  const remove = async () => {
    if (!window.confirm(translate('confirmDelete', { title }))) return;
    setState('deleting');
    try {
      const response = await fetch(`${PROJECTS_ENDPOINT}/${encodeURIComponent(projectId)}`, {
        method: 'DELETE',
      });
      if (response.status === 204) {
        router.refresh();
        return;
      }
    } catch {
      // A network failure leaves the outcome unknown. Allow a retry.
    }
    setState('failed');
  };

  return (
    <div className="border-translate px-4 print:hidden">
      <button
        type="button"
        disabled={state === 'deleting'}
        onClick={remove}
        className="min-h-11 text-sm font-medium text-destructive hover:underline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
      >
        {translate(state === 'deleting' ? 'deleting' : 'deleteProject')}
        <span className="sr-only"> {title}</span>
      </button>
      {state === 'failed' && (
        <p role="alert" className="pb-3 text-sm">
          {translate('deleteFailed')}
        </p>
      )}
    </div>
  );
};
