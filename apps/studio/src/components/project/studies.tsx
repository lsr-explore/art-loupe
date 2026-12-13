'use client';
import { Button } from '@artloupe/fascia/components/ui/button';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { saveWorkspace } from '@/lib/projects/save-workspace';
import type { Workspace, Tool } from '@/lib/projects/workspace';
import type { RunResult } from '@/lib/runs/run-contract';

import { ArtifactCard } from './artifact-gallery';
import { StudyEditor, studyUrl } from './study-editor';

export interface StudioProps {
  reference?: string;
  workspace?: Workspace;
  revision?: number;
  requested?: Tool;
}

export const Studies = ({
  projectId,
  result,
  workspace,
  revision = 0,
  reference = '',
  requested,
  busy,
  update,
}: StudioProps & {
  projectId: string;
  result: RunResult;
  busy: boolean;
  update: (value: Workspace) => void;
}) => {
  const studio = useTranslations('studio'),
    name = useTranslations('project.tools');
  const selected = result.routing.manifest.selected;
  const [saved, setSaved] = useState<Workspace>(
    () =>
      workspace ?? {
        tools: selected.map((item) => item.tool),
        levels: 5,
        shadows: 45,
        notes: '',
        strength: {},
        recommended: Object.fromEntries(selected.map((item) => [item.tool, item.reason ?? ''])),
      },
  );
  const [version, setVersion] = useState(revision);
  const [notes, setNotes] = useState(saved.notes);
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed' | 'saved'>('idle');
  const [editor, setEditor] = useState<Tool | 'catalog' | undefined>(
    requested === 'head_construction' && !result.routing.gate.face_found ? 'catalog' : requested,
  );
  const steps = result.plan?.plan.stages
    .map(
      (stage, index) =>
        `${index + 1}. ${stage.title} · ${stage.minutes} min\n${stage.goal}\n${stage.completion_signal}`,
    )
    .join('\n\n');
  const disabled = busy || status === 'saving';
  const save = async (next: Workspace) => {
    setStatus('saving');
    const ok = await saveWorkspace(projectId, version, next).catch(() => false);
    if (ok) {
      setSaved(next);
      setVersion(version + 1);
    }
    setStatus(ok ? 'saved' : 'failed');
    return ok;
  };
  return (
    <section id="studies" className="grid min-w-0 gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-semibold">{studio('studies')}</h2>
        <Button variant="outline" disabled={disabled} onClick={() => setEditor('catalog')}>
          + {studio('add')}
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {saved.tools.map((tool) => {
          const reason = saved.recommended[tool],
            adjusted =
              (saved.strength[tool] ?? 100) !== 100 ||
              ((tool === 'value_map' || tool === 'value_shapes') && saved.levels !== 5) ||
              (tool === 'outline' && saved.shadows !== 45);
          const item = result.artifacts.find((entry) => entry.tool === tool);
          return (
            <article
              key={tool}
              className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3"
            >
              <p className="text-xs font-semibold text-primary">
                {reason === undefined ? studio('added') : studio('recommended')}
                {adjusted ? ' · ' + studio('edited') : ''}
              </p>
              <ArtifactCard
                key={studyUrl(projectId, tool, saved, result)}
                projectId={projectId}
                tool={tool}
                artifact={item}
                customUrl={studyUrl(projectId, tool, saved, result)}
                description={
                  reason && reason.length < 200 && !/\d+\.\d{2}/.test(reason)
                    ? reason
                    : studio(tool)
                }
              />
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                <Button
                  disabled={disabled}
                  onClick={() => setEditor(tool)}
                  aria-label={studio('adjust') + ' · ' + name(tool)}
                >
                  {studio('adjust')}
                </Button>
                <Button
                  disabled={disabled}
                  variant="ghost"
                  aria-label={studio('remove') + ' · ' + name(tool)}
                  onClick={() =>
                    save({ ...saved, tools: saved.tools.filter((entry) => entry !== tool) })
                  }
                >
                  {studio('remove')}
                </Button>
              </div>
            </article>
          );
        })}
      </div>
      {editor ? (
        <StudyEditor
          projectId={projectId}
          reference={reference}
          initial={editor}
          result={result}
          workspace={saved}
          close={() => setEditor(undefined)}
          apply={save}
        />
      ) : null}
      <section className="grid gap-3 rounded-xl border bg-card p-5">
        <label htmlFor="artist-notes" className="text-lg font-semibold">
          {studio('notes')}
        </label>
        <p className="text-sm text-muted-foreground">{studio('hint')}</p>
        {steps && !notes && steps.length <= 4000 ? (
          <Button className="justify-self-start" variant="outline" onClick={() => setNotes(steps)}>
            {studio('copy')}
          </Button>
        ) : null}
        <textarea
          id="artist-notes"
          maxLength={4000}
          rows={4}
          className="w-full rounded-md border bg-background p-3"
          value={notes}
          onChange={(event) => {
            setStatus('idle');
            setNotes(event.target.value);
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            disabled={disabled || notes === saved.notes}
            onClick={() => save({ ...saved, notes })}
          >
            {studio('save')}
          </Button>
          <Button
            className="h-auto min-h-11 max-w-full whitespace-normal"
            disabled={disabled || !saved.tools.length}
            onClick={async () => {
              const next = { ...saved, notes };
              if (await save(next)) update(next);
            }}
          >
            {studio('revise')}
          </Button>
        </div>
        {!saved.tools.length ? <p>{studio('empty')}</p> : null}
        {status === 'failed' ? <p role="alert">{studio('failed')}</p> : null}
        {status === 'saved' && notes === saved.notes ? (
          <p aria-live="polite">{studio('saved')}</p>
        ) : null}
      </section>
    </section>
  );
};
