'use client';

import { Button } from '@artloupe/fascia/components/ui/button';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { studyUrl, type Tool, type Workspace } from '@/lib/projects/workspace';
import type { RunResult } from '@/lib/runs/run-contract';

type EditorProps = {
  projectId: string;
  tool: Tool;
  workspace: Workspace;
  close: () => void;
  apply: (next: Workspace) => Promise<boolean>;
  result: RunResult;
};

export const StudyEditor = ({ projectId, tool, workspace, close, apply, result }: EditorProps) => {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const [draft, setDraft] = useState(workspace);
  const [ready, setReady] = useState('');
  const [failed, setFailed] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const studio = useTranslations('studio');
  const name = useTranslations('project.tools');
  const artifact = useTranslations('project.artifacts');
  const url = studyUrl(projectId, tool, draft, result);

  // Each preview runs the image pipeline. Wait for slider input to settle.
  const [preview, setPreview] = useState(url);
  useEffect(() => {
    const timer = setTimeout(() => setPreview(url), 200);
    return () => clearTimeout(timer);
  }, [url]);

  const save = async () => {
    setSaving(true);
    setError(false);
    const tools = draft.tools.includes(tool) ? draft.tools : [...draft.tools, tool];
    const ok = await apply({ ...draft, tools });
    if (ok) {
      close();
    } else {
      setSaving(false);
      setError(true);
    }
  };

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
        disabled={saving}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="w-full accent-primary"
      />
    </label>
  );

  return (
    <section aria-labelledby="study-editor-heading" className="grid min-w-0 gap-5 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          ref={heading}
          id="study-editor-heading"
          tabIndex={-1}
          className="text-2xl font-semibold focus:outline-none"
        >
          {name(tool)}
        </h2>
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          {studio('closeStudy')}
        </Button>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
        <section aria-label={studio('preview')} className="min-w-0">
          <figure className="min-w-0 overflow-hidden rounded-xl border bg-card">
            {failed === url ? (
              <p className="p-4" role="alert">
                {artifact('failed')}
              </p>
            ) : null}
            {ready !== url && failed !== url ? (
              <output className="block px-3 py-2 text-sm">{artifact('loading')}</output>
            ) : null}
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img
              key={preview}
              src={preview}
              hidden={failed === url}
              alt={name(tool)}
              onLoad={() => {
                setReady(preview);
                setFailed('');
              }}
              onError={() => setFailed(preview)}
              className="max-h-[65dvh] w-full bg-muted object-contain"
            />
            <figcaption className="p-3 text-sm font-medium">{name(tool)}</figcaption>
          </figure>
        </section>
        <section
          aria-label={studio('settings')}
          className="flex min-w-0 flex-col gap-5 rounded-xl border bg-card p-5"
        >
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
            onClick={save}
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
        </section>
      </div>
    </section>
  );
};
