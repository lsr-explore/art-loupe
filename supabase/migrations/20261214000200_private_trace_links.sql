-- Private mapping only. No artist or project identifiers go to LangSmith.
create table ops.trace_exports (
    run_id uuid primary key,
    trace_id uuid not null unique,
    reserved_at timestamptz not null default now(),
    workspace_id uuid,
    project_id uuid
);
create index trace_exports_month on ops.trace_exports (reserved_at);
revoke all on ops.trace_exports from public, anon, authenticated;
grant select on ops.trace_exports to artloupe_ops_reader;
