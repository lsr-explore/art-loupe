-- The same owner-only policies as the project protect drafts and study settings.
alter table public.projects
  add column last_opened_at timestamptz,
  add column workspace_revision integer not null default 0,
  add column workspace jsonb,
  add constraint workspace_shape check (
    jsonb_typeof(workspace) = 'object' and octet_length(workspace::text) <= 65536
  );
