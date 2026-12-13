'use client';

/**
 * Start a run of this project, then follow it until it ends.
 *
 * The run starts only when the artist asks: a run spends Director tokens, so arriving on the page
 * never starts one. When the page already knows of a run, the panel follows it at once, and the
 * stream replays every event from the start, so a reload shows the same steps and the same result.
 *
 * Progress is announced through a polite live region: the current step, then the outcome. The
 * step list itself is not live, or a screen reader would read every update twice.
 */
import { Alert, AlertDescription, AlertTitle } from '@artloupe/fascia/components/ui/alert';
import { Button } from '@artloupe/fascia/components/ui/button';
import { useTranslations } from 'next-intl';
import { useEffect, useReducer, useState } from 'react';

import { markOpened } from '@/lib/projects/save-workspace';
import type { Workspace } from '@/lib/projects/workspace';
import {
  RUN_EVENT_KINDS,
  RUN_NODES,
  runEventsEndpoint,
  runsEndpoint,
  type RunEvent,
  type RunResult,
  type StartRunResponse,
} from '@/lib/runs/run-contract';

import { PlanSummary } from './plan-summary';
import { RoutingSummary } from './routing-summary';
import { IDLE, applyInvalidStream, applyRunEvent, following, type RunView } from './run-view';
import { Studies, type StudioProps } from './studies';

type Action =
  | { type: 'event'; event: RunEvent }
  | { type: 'invalid_stream' }
  | { type: 'starting' }
  | { type: 'start_failed' }
  | { type: 'follow'; runId: string }
  | { type: 'disconnected' };

const reduce = (view: RunView, action: Action): RunView => {
  switch (action.type) {
    case 'event':
      return applyRunEvent(view, action.event);
    case 'invalid_stream':
      return applyInvalidStream(view);
    case 'starting':
      return { ...IDLE, phase: 'starting' };
    case 'start_failed':
      return { ...IDLE, phase: 'start_failed' };
    case 'follow':
      return following(action.runId);
    case 'disconnected':
      return view.phase === 'running' ? { ...view, phase: 'disconnected' } : view;
  }
};

/** Order the steps the way the graph runs them; anything unknown follows, so it still shows. */
const ordered = (nodes: RunView['nodes']) => {
  const rank = (node: string) => {
    const index = (RUN_NODES as readonly string[]).indexOf(node);
    return index === -1 ? RUN_NODES.length : index;
  };
  return [...nodes].sort((first, second) => rank(first.node) - rank(second.node));
};

interface RunPanelProps extends StudioProps {
  projectId: string;
  /** The project's latest run, if the page found one. */
  initialRunId: string | null;
  initialResult?: RunResult;
  previousResult?: RunResult;
}

export const RunPanel = ({
  projectId,
  initialRunId,
  initialResult,
  previousResult,
  ...studioProps
}: RunPanelProps) => {
  const [previous, setPrevious] = useState(initialResult ?? previousResult);

  useEffect(() => {
    if (studioProps.reference) void markOpened(projectId).catch(() => false);
  }, [projectId, studioProps.reference]);
  const studio = useTranslations('studio');
  const tr = useTranslations('project.run');
  const tn = useTranslations('project.nodes');
  const tf = useTranslations('project.failure');
  const [view, dispatch] = useReducer(reduce, { initialRunId, initialResult }, (saved): RunView => {
    if (saved.initialResult)
      return {
        ...IDLE,
        phase: 'succeeded',
        runId: saved.initialRunId,
        result: saved.initialResult,
      };
    return saved.initialRunId === null ? IDLE : following(saved.initialRunId);
  });
  const [runId, setRunId] = useState(initialResult ? null : initialRunId);

  useEffect(() => {
    if (runId === null) return undefined;
    const source = new EventSource(runEventsEndpoint(runId));
    let finished = false;

    const onEvent = (message: MessageEvent<string>) => {
      let payload: unknown;
      try {
        payload = JSON.parse(message.data);
      } catch {
        payload = undefined;
      }
      // An event without an id is the studio's own `invalid_stream` notice.
      if (message.lastEventId === '' && message.type === 'failed') {
        finished = true;
        source.close();
        dispatch({ type: 'invalid_stream' });
        return;
      }
      // The route handler validated this event against the contract before sending it.
      const event = { seq: Number(message.lastEventId), kind: message.type, payload } as RunEvent;
      dispatch({ type: 'event', event });
      if (event.kind === 'succeeded' || event.kind === 'failed') {
        finished = true;
        source.close();
      }
    };

    for (const kind of RUN_EVENT_KINDS) {
      source.addEventListener(kind, onEvent as EventListener);
    }
    // `EventSource` reconnects by itself after a dropped connection. It gives up only when the
    // server refuses the stream outright, which leaves it CLOSED.
    source.onerror = () => {
      if (!finished && source.readyState === EventSource.CLOSED) {
        dispatch({ type: 'disconnected' });
      }
    };

    return () => {
      finished = true;
      source.close();
    };
  }, [runId]);

  const start = async (preferences?: Workspace) => {
    if (view.result) setPrevious(view.result);
    dispatch({ type: 'starting' });
    try {
      const response = await fetch(runsEndpoint(projectId), {
        method: 'POST',
        ...(preferences
          ? {
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                tools: preferences.tools,
                levels: preferences.levels,
                shadows: preferences.shadows,
                notes: preferences.notes,
              }),
            }
          : {}),
      });
      if (response.status !== 202) {
        dispatch({ type: 'start_failed' });
        return;
      }
      const body = (await response.json()) as StartRunResponse;
      dispatch({ type: 'follow', runId: body.runId });
      setRunId(body.runId);
    } catch {
      dispatch({ type: 'start_failed' });
    }
  };

  // Keep the last successful plan visible during a revision and on failure.
  const result = view.result ?? previous;
  const canStart =
    view.phase === 'idle' || view.phase === 'failed' || view.phase === 'start_failed';
  const nodeName = (node: string) => (tn.has(node) ? tn(node) : node);
  const current = [...view.nodes].reverse().find((entry) => entry.status === 'running');

  const announcement = (() => {
    switch (view.phase) {
      case 'starting':
        return tr('starting');
      case 'running':
        return current ? tr('runningStep', { step: nodeName(current.node) }) : tr('queued');
      case 'succeeded':
        return tr('succeeded');
      case 'failed':
        return tr('failed');
      case 'disconnected':
        return tr('disconnected');
      case 'start_failed':
        return tr('startFailed');
      default:
        return '';
    }
  })();

  return (
    <section aria-labelledby="run-heading" className="flex min-w-0 flex-col gap-6">
      <h2 id="run-heading" className="text-lg font-semibold">
        {tr('title')}
      </h2>

      {/* `<output>` carries the status role natively; `aria-live` is restated for older AT. */}
      <output aria-live="polite" className="text-sm text-muted-foreground">
        {announcement}
      </output>

      {previous && !view.result ? <p className="text-sm">{studio('previous')}</p> : null}
      {canStart && !result ? (
        <div>
          <Button type="button" onClick={() => start(studioProps.workspace)}>
            {view.phase === 'idle' ? tr('start') : tr('retry')}
          </Button>
        </div>
      ) : null}

      {view.nodes.length > 0 && view.phase !== 'succeeded' ? (
        <ol aria-label={tr('stepsLabel')} className="flex flex-col gap-1 text-sm">
          {ordered(view.nodes).map((entry) => (
            <li key={entry.node}>
              <span>{nodeName(entry.node)}</span>
              <span className="text-muted-foreground">
                {' '}
                — {entry.status === 'done' ? tr('stepDone') : tr('stepRunning')}
              </span>
            </li>
          ))}
        </ol>
      ) : null}

      {view.phase === 'failed' && view.failure ? (
        <Alert variant="destructive">
          <AlertTitle>{tr('failedTitle')}</AlertTitle>
          <AlertDescription>{tf(view.failure.reason)}</AlertDescription>
        </Alert>
      ) : null}

      {view.phase === 'disconnected' ? (
        <Alert>
          <AlertTitle>{tr('disconnectedTitle')}</AlertTitle>
          <AlertDescription>{tr('disconnectedHint')}</AlertDescription>
        </Alert>
      ) : null}

      {view.phase === 'start_failed' ? (
        <Alert variant="destructive">
          <AlertTitle>{tr('startFailedTitle')}</AlertTitle>
          <AlertDescription>{tr('startFailedHint')}</AlertDescription>
        </Alert>
      ) : null}

      {result ? (
        <Studies
          {...studioProps}
          projectId={projectId}
          result={result}
          busy={view.phase === 'starting' || view.phase === 'running'}
          update={start}
        />
      ) : null}

      {result ? (
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer font-medium">{tr('routingDetails')}</summary>
          <div className="pt-4">
            <RoutingSummary routing={result.routing} />
          </div>
        </details>
      ) : null}

      {/* A run recorded before plans existed has none; it still shows its routing. */}
      {result?.plan ? (
        <PlanSummary outcome={result.plan} />
      ) : (
        <h2 id="plan-heading" className="text-xl font-medium">
          {studio('plan')}
        </h2>
      )}
    </section>
  );
};
