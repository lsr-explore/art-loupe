'use client';
import { Download, Printer, Shuffle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Calendar } from './calendar';
import { calendarSample } from './calendar-sample';
import { serializeSheet } from './export';
import { locateDrawings } from './grid';
import { formats, monthTitle, type Format, type Worksheet } from './model';
import { sample } from './samples';
import { Sheet } from './sheet';

import styles from './worksheet.module.css';

// SVG text does not wrap automatically. Measure once when the result arrives.
const wrapPrompt = (prompt: string) => {
  const context =
    window.CanvasRenderingContext2D && document.createElement('canvas').getContext('2d');
  if (context) context.font = '14px Arial, sans-serif';
  const lines: string[] = [];
  let line = '';
  for (const char of prompt.replace(/\s+/gu, ' ')) {
    const next = line + char;
    if ((context?.measureText(next).width ?? next.length * 8) > 640) {
      const space = next.lastIndexOf(' ');
      const cut = space > 0 ? space : line.length;
      lines.push(line.slice(0, cut));
      line = next.slice(cut).trimStart();
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
};

const GenerationStatus = ({ subject }: { subject: string }) => {
  const translate = useTranslations('worksheets');
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = window.setInterval(
      () => setSeconds(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, []);
  const tips = [
    translate('warmupLines'),
    translate('warmupCircles'),
    translate('warmupShadow'),
    translate('warmupContour'),
    translate('warmupShapes'),
    translate('warmupHand'),
  ];
  return (
    <div className={styles.progress}>
      <strong>{translate('preparing', { subject })}</strong>
      <span role="timer">{translate('elapsed', { seconds })}</span>
      <p aria-live="polite">{tips[Math.floor(seconds / 7) % tips.length]}</p>
    </div>
  );
};

export const WorksheetMaker = () => {
  const aiNotice = useTranslations('common')('aiNotice');
  const translate = useTranslations('worksheets');
  const locale = useLocale();
  const [format, setFormat] = useState<Format>('sketches');
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [year] = useState(() => new Date().getFullYear());
  const date = { month, year };
  const calendar = format === 'calendar';
  const resultKey = calendar ? monthTitle(date, locale) : format;
  const [topic, setTopic] = useState('');
  const linework = format === 'linework';
  const subject = linework ? '' : topic.trim();
  const [color, setColor] = useState(false);
  const [boxes, setBoxes] = useState(true);
  const [results, setResults] = useState<Record<string, Worksheet>>({});
  const [busy, setBusy] = useState(false);
  const canGenerate = !busy && (calendar || linework || !!subject);
  const [error, setError] = useState('');
  const paper = useRef<HTMLDivElement>(null);
  const ideas = [
    translate('ideas.market'),
    translate('ideas.tide'),
    translate('ideas.flowers'),
    translate('ideas.birds'),
    translate('ideas.teapots'),
    translate('ideas.waves'),
    translate('ideas.mushrooms'),
    translate('ideas.rooftops'),
    translate('ideas.wings'),
    translate('ideas.shells'),
    translate('ideas.citrus'),
    translate('ideas.cabins'),
  ];
  const result = results[resultKey];
  const remaining = useRef<string[]>([]);
  const randomize = () => {
    if (!remaining.current.length) remaining.current = [...ideas];
    const choices = remaining.current.filter((item) => item !== topic);
    const next = choices[Math.floor(Math.random() * choices.length)] ?? remaining.current[0];
    remaining.current = remaining.current.filter((item) => item !== next);
    setTopic(next);
  };
  const generate = async (event: FormEvent) => {
    event.preventDefault();
    if (!canGenerate) return;
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/worksheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          ...(linework ? {} : { topic: subject }),
          images: true,
          locale,
          ...(calendar ? { date } : {}),
        }),
      });
      if (!response.ok) {
        setError(
          translate(
            response.status === 503
              ? 'unavailable'
              : response.status === 429
                ? 'wait'
                : response.status === 401
                  ? 'expired'
                  : linework
                    ? 'lineworkFailed'
                    : 'failed',
          ),
        );
        return;
      }
      const sheet = (await response.json()) as Worksheet;
      if (sheet.artwork) sheet.artwork.edges = await locateDrawings(sheet.artwork);
      sheet.generation = {
        prompt: subject ? wrapPrompt(translate('prompt') + ' · ' + subject) : [],
        timestamp: new Intl.DateTimeFormat(locale, {
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date()),
      };
      setResults((prev) => ({ ...prev, [resultKey]: sheet }));
    } catch {
      setError(translate(linework ? 'lineworkFailed' : 'failed'));
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    const svg = paper.current?.querySelector('svg');
    if (!svg) return;
    let content;
    try {
      content = await serializeSheet(svg);
    } catch {
      setError(translate('downloadFailed'));
      return;
    }
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([content], { type: 'image/svg+xml' }));
    link.href = url;
    link.download =
      'art-loupe-' + format + (calendar ? '-' + date.year + '-' + month : '') + '.svg';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className={styles.maker}>
      <form onSubmit={generate}>
        <h1>{translate('title')}</h1>
        <fieldset disabled={busy}>
          <label>
            {translate('format')}
            <select
              value={format}
              onChange={(change) => {
                setFormat(change.target.value as Format);
                setError('');
              }}
            >
              {formats.map((option) => (
                <option value={option} key={option}>
                  {translate(option)}
                </option>
              ))}
            </select>
          </label>
          {calendar && (
            <label>
              {translate('month')}
              <select
                value={month}
                onChange={(change) => {
                  setMonth(Number(change.target.value));
                  setError('');
                }}
              >
                {Array.from({ length: 12 }, (_, index) => (
                  <option key={index} value={index + 1}>
                    {monthTitle({ ...date, month: index + 1 }, locale)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {linework ? (
            <small>{translate('randomLinework')}</small>
          ) : (
            <>
              {' '}
              <label>
                {translate(calendar ? 'theme' : 'topic')}
                <textarea
                  maxLength={240}
                  rows={3}
                  required={!calendar}
                  value={topic}
                  placeholder={calendar ? translate('mixed') : ideas[formats.indexOf(format)]}
                  onChange={(change) => setTopic(change.target.value)}
                />
              </label>
              <button type="button" onClick={randomize}>
                <Shuffle size={16} />
                {translate('random')}
              </button>
            </>
          )}
          <small>
            <strong>{translate('imageStyle')}</strong>
            <br />
            {translate('imageCost', { count: calendar ? 2 : 1 })}
          </small>
          {linework && (
            <label>
              <input
                type="checkbox"
                checked={boxes}
                onChange={(change) => setBoxes(change.target.checked)}
              />
              {translate('boxes')}
            </label>
          )}
          {format === 'steps' && (
            <label>
              <input
                type="checkbox"
                checked={color}
                onChange={(change) => setColor(change.target.checked)}
              />
              {translate('color')}
            </label>
          )}
          <button type="submit" disabled={!canGenerate}>
            {translate(busy ? 'busy' : 'submit')}
          </button>
        </fieldset>
        {busy && (
          <GenerationStatus subject={calendar ? monthTitle(date, locale) : translate(format)} />
        )}
        {!linework && <p>{translate(calendar ? 'calendarPrivacy' : 'privacy')}</p>}
        <p>{aiNotice}</p>
        {error && <p role="alert">{error}</p>}
      </form>
      <section>
        <div className={styles.actions}>
          <output>{busy ? translate('busy') : result ? result.title : translate('sample')}</output>
          <button disabled={busy} onClick={download}>
            <Download size={16} />
            {translate('download')}
          </button>
          <button disabled={busy} onClick={() => window.print()}>
            <Printer size={16} />
            {translate('print')}
          </button>
        </div>
        <div ref={paper} className={styles.paper}>
          {calendar ? (
            <Calendar
              date={date}
              sheet={result ?? calendarSample(date, locale === 'es')}
              example={!result}
            />
          ) : (
            <Sheet
              sheet={result ?? sample(format, locale === 'es')}
              format={format}
              boxes={boxes}
              color={color}
              example={!result}
            />
          )}
        </div>
      </section>
    </div>
  );
};
