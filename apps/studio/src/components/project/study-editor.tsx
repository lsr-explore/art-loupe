'use client';

import { Button } from '@artloupe/fascia/components/ui/button';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import type { Workspace, Tool } from '@/lib/projects/workspace';
import type { RunResult } from '@/lib/runs/run-contract';

import { ToolCatalog } from './tool-catalog';

export const studyUrl = (
  projectId: string,
  tool: Tool,
  workspace: Workspace,
  result: RunResult,
) => {
  const artifact = result.artifacts.find((item) => item.tool === tool);
  const params = new URLSearchParams({
    levels: String(workspace.levels),
    shadows: String(workspace.shadows),
    strength: String(workspace.strength[tool] ?? 100),
  });
  if (artifact) {
    params.set('version', artifact.tool_version);
    params.set('checksum', artifact.source_checksum);
  }
  return '/api/projects/' + projectId + '/artifacts/' + tool + '?' + params;
};

type EditorProps = {
  projectId: string;
  reference: string;
  initial: Tool | 'catalog';
  workspace: Workspace;
  result: RunResult;
  close: () => void;
  apply: (next: Workspace) => Promise<boolean>;
};
export const StudyEditor = ({
  projectId,
  reference,
  initial,
  workspace,
  result,
  close,
  apply,
}: EditorProps) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tool, setTool] = useState<Tool | 'catalog'>(initial);
  const [draft, setDraft] = useState(workspace);
  const [original, setOriginal] = useState(false);
  const [ready, setReady] = useState(''),
    [failed, setFailed] = useState('');
  const [saving, setSaving] = useState(false),
    [error, setError] = useState(false);
  const studio = useTranslations('studio'),
    name = useTranslations('project.tools'),
    artifact = useTranslations('project.artifacts');
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const url = tool === 'catalog' ? '' : studyUrl(projectId, tool, draft, result);
  // Each rendered preview runs the image pipeline. Wait for the slider to settle.
  const [preview, setPreview] = useState(url);
  useEffect(() => {
    const timer = setTimeout(() => setPreview(url), 200);
    return () => clearTimeout(timer);
  }, [url]);
  const range = (
    label: string,
    min: number,
    max: number,
    value: number,
    onChange: (num: number) => void,
  ) => (
    <label className="mt-4 grid gap-2 text-sm">
      <span>
        {label} · {value}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="w-full accent-primary"
      />
    </label>
  );
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      aria-labelledby="tool-title"
      className="fixed inset-0 m-auto max-h-[94dvh] w-[96vw] max-w-7xl overflow-auto rounded-xl bg-background text-foreground shadow-xl backdrop:bg-black/60"
    >
      <header className="flex items-center justify-between gap-2 border-b bg-card p-4">
        <h2 id="tool-title" className="text-xl font-semibold">
          {tool === 'catalog' ? studio('add') : name(tool)}
        </h2>
        <Button variant="outline" onClick={close}>
          {studio('close')}
        </Button>
      </header>
      {tool === 'catalog' ? (
        <div className="mx-auto max-w-4xl p-5">
          <ToolCatalog face={result.routing.gate.face_found} onSelect={setTool} />
        </div>
      ) : (
        <div className="grid lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="flex min-h-60 flex-col items-center justify-center gap-3 bg-muted p-3 lg:col-start-2 lg:row-start-1 lg:min-h-[65vh]">
            {failed === url && !original ? <p role="alert">{artifact('failed')}</p> : null}
            {ready !== url && failed !== url ? <output>{artifact('loading')}</output> : null}
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img
              key={preview}
              src={preview || undefined}
              hidden={original || failed === url}
              alt={name(tool)}
              onLoad={() => {
                setReady(preview);
                setFailed('');
              }}
              onError={() => setFailed(preview)}
              className="max-h-[49dvh] w-full object-contain lg:max-h-[66dvh]"
            />
            {original ? (
              // oxlint-disable-next-line nextjs/no-img-element
              <img
                src={reference}
                alt={studio('reference')}
                className="max-h-[49dvh] w-full object-contain lg:max-h-[66dvh]"
              />
            ) : null}
            <Button
              variant="outline"
              aria-pressed={original}
              onClick={() => setOriginal(!original)}
            >
              {original ? studio('result') : studio('compare')}
            </Button>
          </div>
          <div className="flex flex-col gap-5 bg-card p-5 lg:col-start-1 lg:row-start-1">
            <p className="text-sm">{studio(tool)}</p>
            {tool === 'value_map' || tool === 'value_shapes' || tool === 'outline' ? (
              <details open className="border-t pt-4">
                <summary className="cursor-pointer font-medium">{studio('settings')}</summary>
                {tool === 'outline'
                  ? range(studio('shadows'), 10, 100, draft.shadows, (shadows) =>
                      setDraft({ ...draft, shadows }),
                    )
                  : range(studio('levels'), 2, 10, draft.levels, (levels) =>
                      setDraft({ ...draft, levels }),
                    )}
              </details>
            ) : null}
            <details open className="border-t pt-4">
              <summary className="cursor-pointer font-medium">{studio('view')}</summary>
              {range(studio('strength'), 10, 100, draft.strength[tool] ?? 100, (value) =>
                setDraft({ ...draft, strength: { ...draft.strength, [tool]: value } }),
              )}
            </details>
            {error ? <p role="alert">{studio('failed')}</p> : null}
            <Button
              disabled={saving || preview !== url || ready !== url || failed === url}
              onClick={async () => {
                setSaving(true);
                const ok = await apply({
                  ...draft,
                  tools: draft.tools.includes(tool) ? draft.tools : [...draft.tools, tool],
                });
                if (ok) close();
                else {
                  setSaving(false);
                  setError(true);
                }
              }}
            >
              {studio('apply')}
            </Button>
            <a
              href={url + '&download=1'}
              download={tool + '.png'}
              className="text-center text-sm underline"
            >
              {artifact('download')}
            </a>
          </div>
        </div>
      )}
    </dialog>
  );
};
