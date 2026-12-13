'use client';
import { Button } from '@artloupe/fascia/components/ui/button';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { saveWorkspace } from '@/lib/projects/save-workspace';
import { initialWorkspace, studyUrl, type Workspace, type Tool } from '@/lib/projects/workspace';
import type { RunResult } from '@/lib/runs/run-contract';

import { ArtifactCard } from './artifact-gallery';
import { PlanSummary } from './plan-summary';
import { RoutingSummary } from './routing-summary';
import { StudyEditor } from './study-editor';
import { ToolCatalog } from './tool-catalog';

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
  requested,
  busy,
  update,
  referenceView,
}: StudioProps & {
  projectId: string;
  result: RunResult;
  busy: boolean;
  update: (value: Workspace) => void;
  referenceView?: ReactNode;
}) => {
  const studio = useTranslations('studio'),
    name = useTranslations('project.tools');
  const [saved, setSaved] = useState(() => workspace ?? initialWorkspace(result));
  const [version, setVersion] = useState(revision);
  const [notes, setNotes] = useState(saved.notes);
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed' | 'saved'>('idle');
  const [catalogOpen, setCatalogOpen] = useState(
    requested === 'head_construction' && !result.routing.gate.face_found,
  );
  const [editing, setEditing] = useState(catalogOpen ? undefined : requested);
  const opener = useRef<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const catalog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!catalogOpen) return;
    const dialog = catalog.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [catalogOpen]);
  useEffect(() => {
    if (editing || !opener.current) return;
    (opener.current.isConnected ? opener.current : addButton.current)?.focus();
    opener.current = null;
  }, [editing]);
  const openStudy = (tool: Tool, trigger: HTMLElement | null) => {
    opener.current = trigger;
    setCatalogOpen(false);
    setEditing(tool);
  };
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
  const run = useTranslations('project.run');
  const decisions = (
    <details className="rounded-lg border p-4">
      <summary className="cursor-pointer font-medium">{run('routingDetails')}</summary>
      <div className="pt-4">
        <RoutingSummary routing={result.routing} />
      </div>
    </details>
  );
  const artistNotes = (
    <>
      <section className="grid gap-3 rounded-xl border bg-card p-5 print:hidden">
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
      {saved.notes ? (
        <section className="hidden print:block">
          <h3 className="font-semibold">{studio('notes')}</h3>
          <p className="whitespace-pre-wrap">{saved.notes}</p>
        </section>
      ) : null}
    </>
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <aside className="grid min-w-0 gap-5 lg:sticky lg:top-4 print:static">
        {referenceView}
        <div id="studies" className="grid min-w-0 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2" data-print-part>
            <h2 id="studies-heading" className="text-xl font-semibold">
              {studio('studies')}
            </h2>
            <Button
              ref={addButton}
              variant="outline"
              className="print:hidden"
              disabled={disabled}
              onClick={() => setCatalogOpen(true)}
            >
              + {studio('add')}
            </Button>
          </div>
          {/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- Keyboard users can scroll the studies without entering a card. */}
          <section
            aria-labelledby="studies-heading"
            tabIndex={0}
            className="grid max-h-[min(60dvh,36rem)] gap-3 overflow-y-auto overscroll-contain pr-2 focus-visible:outline-2 focus-visible:outline-ring lg:max-h-[clamp(12rem,calc(100dvh-25rem),36rem)] print:max-h-none print:overflow-visible print:pr-0"
            data-print-part
          >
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
                  className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 print:mb-4 print:break-inside-avoid"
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
                    onOpen={disabled ? undefined : (trigger) => openStudy(tool, trigger)}
                    description={
                      reason && reason.length < 200 && !/\d+\.\d{2}/.test(reason)
                        ? reason
                        : studio(tool)
                    }
                  />
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 print:hidden">
                    <Button
                      disabled={disabled}
                      aria-label={studio('adjust') + ' · ' + name(tool)}
                      onClick={(event) => openStudy(tool, event.currentTarget)}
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
          </section>
          {/* oxlint-enable jsx-a11y/no-noninteractive-tabindex */}
          {catalogOpen ? (
            <dialog
              ref={catalog}
              onCancel={() => setCatalogOpen(false)}
              aria-labelledby="study-catalog-heading"
              className="fixed inset-0 m-auto max-h-[90dvh] w-[92vw] max-w-4xl overflow-auto rounded-xl bg-background p-5 text-foreground backdrop:bg-black/60"
            >
              <div className="mb-4 flex items-center justify-between gap-4">
                <h2 id="study-catalog-heading" className="text-xl font-semibold">
                  {studio('add')}
                </h2>
                <Button variant="outline" onClick={() => setCatalogOpen(false)}>
                  {studio('cancel')}
                </Button>
              </div>
              <ToolCatalog
                onSelect={(tool) => openStudy(tool, addButton.current)}
                face={result.routing.gate.face_found}
              />
            </dialog>
          ) : null}
        </div>
      </aside>

      <div className="min-w-0">
        {editing ? (
          <StudyEditor
            key={editing}
            projectId={projectId}
            tool={editing}
            workspace={saved}
            result={result}
            close={() => setEditing(undefined)}
            apply={save}
          />
        ) : null}
        <div hidden={Boolean(editing)} data-plan-workspace>
          {result.plan ? (
            <PlanSummary outcome={result.plan} notes={artistNotes} decisions={decisions} />
          ) : (
            <div className="grid gap-5">
              <h2 id="plan-heading" className="text-xl font-medium">
                {studio('plan')}
              </h2>
              {artistNotes}
              {decisions}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
