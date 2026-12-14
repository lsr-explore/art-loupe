'use client';

import {
  Dices,
  Download,
  Feather,
  Lock,
  Mountain,
  Orbit,
  Palette,
  Printer,
  SlidersHorizontal,
  Sunrise,
  Upload,
  WandSparkles,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSyncExternalStore, useEffect, useRef, useState, type CSSProperties } from 'react';

import { diceSchema, namedSet, limit, readLibrary, type NamedSet } from './model';

import styles from './drawing-dice.module.css';

const dice = [
  ['subject', Orbit, '#ffab93'],
  ['place', Mountain, '#87d9c2'],
  ['light', Sunrise, '#ffda72'],
  ['medium', Feather, '#9cccf7'],
  ['palette', Palette, '#c7b1fa'],
  ['twist', WandSparkles, '#f7afce'],
] as const;
const flightMs = 1400;
const staggerMs = 25;
type Category = (typeof dice)[number][0];
const action =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-muted disabled:opacity-50';
const primary =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50';

const download = (set: NamedSet) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(set, null, 2)], { type: 'application/json' }),
  );
  link.download = 'art-loupe-drawing-dice.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

const subscribe = () => () => {};
// Read browser-only data once, after hydration, without rendering a stale starter set.
export const DrawingDice = ({
  username,
  demo = false,
}: { username: string; demo?: false } | { demo: true; username?: never }) => {
  const locale = useLocale();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const storageKey =
    username === undefined
      ? 'art-loupe:demo:dice:v1:' + locale
      : 'art-loupe:drawing-dice:v1:' + encodeURIComponent(username) + ':' + locale;
  return mounted ? <DiceStudio demo={demo} key={storageKey} storageKey={storageKey} /> : null;
};

const DiceStudio = ({ storageKey, demo }: { storageKey: string; demo: boolean }) => {
  const locale = useLocale();
  const translate = useTranslations('dice');
  const aiNotice = useTranslations('common')('aiNotice');
  const title = useTranslations('studio')('drawingDice');
  const original = {
    subject: translate('subjects').split('|'),
    place: translate('places').split('|'),
    light: translate('lights').split('|'),
    medium: translate('mediums').split('|'),
    palette: translate('palettes').split('|'),
    twist: translate('twists').split('|'),
  };
  const [library, setLibrary] = useState(() => readLibrary(storageKey));
  const [selected, select] = useState(library.sets[0]?.name ?? '');
  const active = library.sets.find((item) => item.name === selected);
  const set = active?.dice ?? original;
  const [draft, setDraft] = useState<NamedSet | null>(null);
  const [editing, setEditing] = useState('');
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<
    'invalid' | 'failed' | 'unavailable' | 'wait' | 'full' | 'duplicate' | null
  >(null);
  const [held, setHeld] = useState<Category[]>([]);
  const [indices, setIndices] = useState(() => dice.map(() => 0));
  const [rolling, setRolling] = useState(false);
  const tray = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!rolling) return;
    const timer = setTimeout(() => setRolling(false), flightMs + staggerMs * (dice.length - 1));
    return () => clearTimeout(timer);
  }, [rolling]);

  const choose = (name: string) => {
    select(name);
    setError(null);
    setDraft(null);
    setHeld([]);
    setIndices(dice.map(() => 0));
  };

  const persist = (sets: NamedSet[], name: string) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(sets));
      setLibrary({ sets, failed: false });
    } catch {
      setLibrary({ sets, failed: true });
    }
    choose(name);
  };

  const edit = (item: NamedSet, existing = '') => {
    setError(null);
    setEditing(existing);
    setDraft(item);
  };

  const save = (item: NamedSet) => {
    const parsed = namedSet.safeParse(item);
    if (!parsed.success) return setError('invalid');
    const next = parsed.data;
    const remaining =
      next.name === editing ? library.sets.filter((entry) => entry.name !== editing) : library.sets;
    if (remaining.some((entry) => entry.name === next.name)) return setError('duplicate');
    if (remaining.length >= limit) return setError('full');
    persist([next, ...remaining], next.name);
  };

  const load = async (input: File) => {
    try {
      if (input.size > 16000) throw new Error();
      edit(namedSet.parse(JSON.parse(await input.text())));
    } catch {
      setError('invalid');
    }
  };

  const generate = async () => {
    if (demo) return;
    setError(null);
    setBusy(true);
    try {
      const result = await fetch('/api/worksheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format: 'dice', topic: topic.trim(), locale }),
      });
      if (!result.ok)
        return setError(
          result.status === 503 ? 'unavailable' : result.status === 429 ? 'wait' : 'failed',
        );
      edit({ name: topic.trim().slice(0, 40), dice: diceSchema.parse(await result.json()) });
    } catch {
      setError('failed');
    } finally {
      setBusy(false);
    }
  };

  const roll = () => {
    setIndices(
      dice.map(([key], position) =>
        held.includes(key) ? indices[position] : Math.floor(Math.random() * 6),
      ),
    );
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !tray.current) return;

    // Measure before the animation so every grid layout shares one launch point.
    const bounds = tray.current.getBoundingClientRect();
    const stages = tray.current.querySelectorAll<HTMLElement>('[data-stage]');
    const targets = Array.from(stages, (stage) => stage.getBoundingClientRect());
    stages.forEach((stage, index) => {
      const target = targets[index];
      const offsetX = bounds.left + bounds.width / 2 - (target.left + target.width / 2);
      const offsetY = bounds.top + 38 - (target.top + target.height / 2);
      stage.style.setProperty('--launch-x', offsetX + 'px');
      stage.style.setProperty('--launch-y', offsetY + 'px');
    });
    setRolling(true);
  };
  const values = Object.fromEntries(
    dice.map(([key], position) => [key, set[key][indices[position]]]),
  ) as Record<Category, string>;
  const allHeld = held.length === dice.length;
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {draft ? translate('help') : translate('hint')}
          </p>
        </div>
        {!draft && (
          <div className="flex flex-wrap gap-2">
            <button
              className={action}
              disabled={rolling || busy}
              onClick={() => edit({ name: selected, dice: set }, selected)}
            >
              <SlidersHorizontal size={16} />
              {translate('edit')}
            </button>
            <button
              className={action}
              onClick={() => download({ name: selected || translate('starter'), dice: set })}
            >
              <Download size={16} />
              {translate('download')}
            </button>
            <button
              className={action}
              disabled={rolling || busy}
              onClick={() => file.current?.click()}
            >
              <Upload size={16} />
              {translate('load')}
            </button>
            <button className={action} onClick={() => window.print()}>
              <Printer size={16} />
              {translate('print')}
            </button>
            <input
              hidden
              type="file"
              accept=".json,application/json"
              ref={file}
              aria-label={translate('load')}
              onChange={(event) => {
                const input = event.target.files?.[0];
                event.target.value = '';
                if (input) void load(input);
              }}
            />
          </div>
        )}
      </div>
      {library.failed && <p role="alert">{translate('storage')}</p>}
      {!draft && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            {!demo && (
              <form
                className="flex flex-1 basis-96 flex-wrap items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void generate();
                }}
              >
                <label className="grid flex-1 basis-48 gap-1 text-sm font-medium">
                  {translate('theme')}
                  <input
                    className="min-h-11 min-w-0 rounded-lg border bg-card px-3"
                    value={topic}
                    onChange={(event) => setTopic(event.target.value)}
                    maxLength={120}
                    required
                    pattern=".*\S.*"
                    placeholder={translate('example')}
                    disabled={busy}
                  />
                </label>
                <button
                  className={primary}
                  disabled={busy || rolling || library.sets.length >= limit}
                >
                  <WandSparkles size={18} />
                  {busy ? translate('working') : translate('generate')}
                </button>
                <p className="basis-full text-xs text-muted-foreground">{translate('privacy')}</p>
                <p className="basis-full text-xs text-muted-foreground">{aiNotice}</p>
              </form>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <label className="grid min-w-0 gap-1 text-sm font-medium">
                {translate('library', { count: library.sets.length })}
                <select
                  className="min-h-11 w-56 max-w-full rounded-lg border bg-card px-3"
                  value={selected}
                  disabled={busy || rolling}
                  onChange={(event) => choose(event.target.value)}
                >
                  <option value="">{translate('starter')}</option>
                  {library.sets.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              {active && (
                <button
                  className={action}
                  disabled={rolling || busy}
                  onClick={() => {
                    if (window.confirm(translate('confirm', { name: selected })))
                      persist(
                        library.sets.filter((item) => item.name !== selected),
                        '',
                      );
                  }}
                >
                  {translate('remove')}
                </button>
              )}
            </div>
          </div>
          {library.sets.length === limit && <p>{translate('full')}</p>}
        </>
      )}
      {!draft && error && <p role="alert">{translate(error)}</p>}
      {draft ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save(draft);
          }}
        >
          <label className="mb-4 grid max-w-sm gap-1 font-medium">
            {translate('name')}
            <input
              className="min-h-11 rounded-lg border bg-card px-3"
              required
              pattern=".*\S.*"
              maxLength={40}
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dice.map(([key, Icon, color]) => (
              <fieldset key={key} className="min-w-0 rounded-xl border bg-card p-4">
                <legend
                  className="flex items-center gap-2 rounded-lg px-3 py-1 font-semibold text-slate-900"
                  style={{ background: color }}
                >
                  <Icon size={18} />
                  {translate(key)}
                </legend>
                {draft.dice[key].map((value, position) => (
                  <label key={position} className="mt-2 flex items-center gap-3 text-sm">
                    <span className="sr-only">{translate('face', { number: position + 1 })}</span>
                    <span aria-hidden>{position + 1}</span>
                    <input
                      className="min-h-10 min-w-0 flex-1 rounded-md border bg-background px-3"
                      required
                      pattern=".*\S.*"
                      maxLength={18}
                      value={value}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          dice: {
                            ...draft.dice,
                            [key]: draft.dice[key].map((face, index) =>
                              position === index ? event.target.value : face,
                            ),
                          },
                        })
                      }
                    />
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <div className="sticky bottom-0 mt-4 flex flex-wrap gap-2 bg-background py-3">
            {error && (
              <p role="alert" className="basis-full">
                {translate(error)}
              </p>
            )}
            <button className={primary}>{translate('save')}</button>
            <button
              type="button"
              className={action}
              onClick={() => {
                setDraft(null);
                setError(null);
              }}
            >
              {translate('cancel')}
            </button>
            <button
              type="button"
              className={action}
              onClick={() => setDraft({ ...draft, dice: original })}
            >
              {translate('reset')}
            </button>
          </div>
        </form>
      ) : (
        <>
          <article data-print-plan className="hidden">
            <h1 className="text-2xl font-bold">
              {title} · {selected || translate('starter')}
            </h1>
            <p className="text-lg">{translate('sentence', values)}</p>
            <div className="grid grid-cols-3 gap-4">
              {dice.map(([key, Icon], position) => (
                <section key={key} className="break-inside-avoid rounded-lg border p-3">
                  <h2 className="mb-2 flex items-center gap-2 font-bold">
                    <Icon size={18} />
                    {translate(key)}
                  </h2>
                  <ol className="list-inside list-decimal text-sm leading-6">
                    {set[key].map((face, index) => (
                      <li
                        key={index}
                        className={indices[position] === index ? 'font-bold underline' : ''}
                      >
                        {face}
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          </article>
          <div
            ref={tray}
            className={styles.tray}
            style={{ '--flight': flightMs + 'ms' } as CSSProperties}
          >
            {dice.map(([key, Icon, color], position) => {
              const locked = held.includes(key);
              return (
                <button
                  key={key}
                  className={styles.die}
                  style={
                    {
                      '--paint': color,
                      '--delay': [1, 4, 0, 3, 5, 2][position] * staggerMs + 'ms',
                      '--spin': position % 2 ? -1 : 1,
                    } as CSSProperties
                  }
                  aria-pressed={locked}
                  aria-label={translate(key) + ': ' + values[key]}
                  disabled={rolling || busy}
                  data-roll={rolling && !locked}
                  onClick={() =>
                    setHeld(locked ? held.filter((category) => category !== key) : [...held, key])
                  }
                >
                  <span data-stage className={styles.stage} aria-hidden>
                    <span className={styles.cube}>
                      {set[key].map((_, side) => (
                        <span key={side} className={styles.face}>
                          {side === 0 ? (
                            <>
                              <Icon strokeWidth={1.6} />
                              <span>{values[key]}</span>
                            </>
                          ) : (
                            <span className={styles.pips} />
                          )}
                        </span>
                      ))}
                    </span>
                  </span>
                  <span className={styles.label}>
                    {locked && <Lock size={14} />}
                    {translate(key)}
                  </span>
                </button>
              );
            })}
          </div>
          <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border bg-card p-6">
            <div className="min-w-0 flex-1 basis-80">
              <h2 className="text-sm font-semibold text-primary">{translate('prompt')}</h2>
              <p
                aria-live="polite"
                aria-busy={rolling}
                className="mt-2 text-xl text-pretty wrap-anywhere sm:text-2xl"
              >
                {translate('sentence', values)}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button className={primary} disabled={rolling || allHeld} onClick={roll}>
                <Dices size={20} />
                {rolling ? translate('busy') : translate('roll')}
              </button>
              {allHeld && <p className="text-sm">{translate('release')}</p>}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
