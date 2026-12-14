-- One embedding token costs $0.00000002. Preserve it before aggregating.
alter table public.run_node_metrics alter column cost_usd type numeric(14,8);

-- Only reprice known, complete embedding measurements. Never overwrite a recorded cost.
update public.run_node_metrics
set cost_usd = input_tokens * 0.00000002
where cost_usd is null and model = 'text-embedding-3-small'
  and input_tokens > 0 and output_tokens = 0
  and cache_read_tokens = 0 and cache_write_tokens = 0;

-- Each Studio provider call has a unique sequence within its signed request.
create unique index practice_call_once on public.run_node_metrics (run_id, (inference->0->>'call_id'))
where run_id like 'practice:%';
