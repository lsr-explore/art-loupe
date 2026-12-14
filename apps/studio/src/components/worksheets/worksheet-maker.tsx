'use client';
import { Download, Printer, Shuffle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Calendar } from './calendar';
import { calendarSample } from './calendar-sample';
import { locateDrawings } from './grid';
import { formats, monthTitle, type Format, type Worksheet } from './model';
import { sample } from './samples';
import { Sheet } from './sheet';

import styles from './worksheet.module.css';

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
  const translate = useTranslations('worksheets');
  const locale = useLocale();
  const [format, setFormat] = useState<Format>('sketches');
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [year] = useState(() => new Date().getFullYear());
  const date = { month, year };
  const calendar = format === 'calendar';
  const resultKey = calendar ? monthTitle(date, locale) : format;
  const [topic, setTopic] = useState('');
  const [images, setImages] = useState(true);
  const [color, setColor] = useState(false);
  const [boxes, setBoxes] = useState(true);
  const [results, setResults] = useState<Record<string, Worksheet>>({});
  const [busy, setBusy] = useState(false);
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
  const randomize = () => {
    const choices = ideas.filter((item) => item !== topic);
    setTopic(choices[Math.floor(Math.random() * choices.length)]);
  };
  const generate = async (event: FormEvent) => {
    event.preventDefault();
    if ((!calendar && !topic.trim()) || busy) return;
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/worksheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          topic: topic.trim(),
          images,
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
                  : 'failed',
          ),
        );
        return;
      }
      const sheet = (await response.json()) as Worksheet;
      if (sheet.artwork) sheet.artwork.edges = await locateDrawings(sheet.artwork);
      setResults((prev) => ({ ...prev, [resultKey]: sheet }));
    } catch {
      setError(translate('failed'));
    } finally {
      setBusy(false);
    }
  };
  const download = () => {
    const svg = paper.current?.querySelector('svg');
    if (!svg) return;
    const link = document.createElement('a');
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }),
    );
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
          <label>
            {translate('style')}
            <select
              value={images ? 'image' : 'vector'}
              onChange={(event) => setImages(event.target.value === 'image')}
            >
              <option value="image">{translate('imageStyle')}</option>
              <option value="vector">{translate('vectorStyle')}</option>
            </select>
          </label>
          {images && <small>{translate('imageCost', { count: calendar ? 2 : 1 })}</small>}
          {format === 'linework' && (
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
          <button type="submit" disabled={(!calendar && !topic.trim()) || busy}>
            {translate(busy ? 'busy' : 'submit')}
          </button>
        </fieldset>
        {busy && (
          <GenerationStatus subject={calendar ? monthTitle(date, locale) : translate(format)} />
        )}
        <p>{translate(calendar ? 'calendarPrivacy' : 'privacy')}</p>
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
