'use server';

import { getAccessToken } from '@artloupe/auth/server';
import { getLocale } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { env } from '@/env';

import { workspaceSchema, type Workspace } from './workspace';

const patch = async (id: string, fields: object, condition = '') => {
  if (!z.uuid().safeParse(id).success || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return false;
  const token = await getAccessToken();
  if (!token) return false;
  const response = await fetch(
    new URL('/rest/v1/projects?id=eq.' + id + condition + '&select=id', env.SUPABASE_URL),
    {
      method: 'PATCH',
      headers: {
        authorization: 'Bearer ' + token,
        apikey: env.SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(fields),
      cache: 'no-store',
      redirect: 'error',
    },
  );
  if (!response.ok) return false;
  const rows = await response.json();
  return Array.isArray(rows) && rows.length === 1;
};
export const markOpened = async (id: string) => {
  return patch(id, { last_opened_at: new Date().toISOString() });
};
export const saveWorkspace = async (id: string, revision: number, workspace: Workspace) => {
  const parsed = workspaceSchema.safeParse(workspace);
  if (!parsed.success || !Number.isSafeInteger(revision)) return false;
  const ok = await patch(
    id,
    { workspace: parsed.data, workspace_revision: revision + 1 },
    '&workspace_revision=eq.' + revision,
  );
  if (ok) revalidatePath(`/${await getLocale()}/projects/${id}`);
  return ok;
};
