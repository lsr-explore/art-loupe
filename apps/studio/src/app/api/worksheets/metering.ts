import { randomUUID, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import { practiceModels } from '@artloupe/schemas/practice-models';
import { z } from 'zod/v4';

import { env } from '@/env';
import { cloudRunHeaders } from '@/lib/inspiration/cloud-run';

type Task = keyof typeof practiceModels;
const count = z.number().int().nonnegative().max(10_000_000);
const details = z.object({ cached_tokens: count.optional(), image_tokens: count.optional() });
const usage = z.union([
  z.object({
    prompt_tokens: count,
    completion_tokens: count,
    prompt_tokens_details: details.optional(),
  }),
  z.object({ input_tokens: count, output_tokens: count, input_tokens_details: details.optional() }),
]);
const responseFields = z.object({
  model: z
    .string()
    .regex(/^gpt-[a-z0-9.-]{1,80}$/)
    .optional(),
  usage: z.unknown().optional(),
});

export const tokenCounts = (raw: unknown) => {
  const parsed = usage.safeParse(raw);
  if (!parsed.success) return null;
  const data = parsed.data;
  const [input, output, detail] =
    'prompt_tokens' in data
      ? [data.prompt_tokens, data.completion_tokens, data.prompt_tokens_details]
      : [data.input_tokens, data.output_tokens, data.input_tokens_details];
  const cached = detail?.cached_tokens ?? 0;
  // Worksheet images use text prompts only. Never apply text rates to image inputs.
  if (cached > input || detail?.image_tokens || input + output === 0) return null;
  return { input_tokens: input - cached, output_tokens: output, cache_read_tokens: cached };
};

// A failed page must not end the request before its siblings have recorded their usage.
export const finishBatch = async <Value>(calls: Promise<Value>[]) => {
  const results = await Promise.allSettled(calls);
  return results.map((result) => {
    if (result.status === 'rejected') throw result.reason;
    return result.value;
  });
};

export class PracticeMeter {
  private readonly runId = randomUUID();
  constructor(private readonly dice: boolean) {}

  async call(task: Task, request: (model: string) => Promise<Response>) {
    const node = this.dice ? 'drawing-dice' : task;
    const requested = practiceModels[node];
    const started = Date.now();
    const response = await request(requested);
    const raw: unknown = await response.json().catch(() => null);
    const fields = responseFields.safeParse(raw).data;
    if (response.ok || fields?.usage) {
      const body = JSON.stringify({
        run_id: this.runId,
        call_id: randomUUID(),
        node,
        model: fields?.model ?? requested,
        started_ms: started,
        duration_ms: Math.max(0, Date.now() - started),
        status: response.ok ? 'ok' : 'error',
        usage: tokenCounts(fields?.usage),
      });
      await sendReceipt(body);
    }
    return { response, raw };
  }
}

const sendReceipt = async (body: string) => {
  if (!env.ARTLOUPE_AGENT_URL) return;
  try {
    const key = (
      await readFile(env.PRACTICE_METERING_KEY_FILE ?? '/run/secrets/practice_metering_key', 'utf8')
    ).trim();
    if (key.length < 32) throw new Error();
    // Sign the exact UTF-8 receipt bytes verified by the agent's practice_metrics endpoint.
    const signingKey = await webcrypto.subtle.importKey(
      'raw',
      Buffer.from(key),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const signature = await webcrypto.subtle.sign('HMAC', signingKey, Buffer.from(body));
    const signal = AbortSignal.timeout(2500);
    const identity = await cloudRunHeaders(env.ARTLOUPE_AGENT_URL, signal);
    const result = await fetch(new URL('/internal/practice-usage', env.ARTLOUPE_AGENT_URL), {
      method: 'POST',
      signal,
      cache: 'no-store',
      redirect: 'error',
      headers: {
        ...identity,
        'Content-Type': 'application/json',
        'X-Practice-Signature': Buffer.from(signature).toString('hex'),
      },
      body,
    });
    if (result.status !== 204) throw new Error();
  } catch {
    // Metering must never trigger another paid request or expose provider content.
    console.warn('Practice usage could not be recorded.');
  }
};
