'use client';

import { Button } from '@artloupe/fascia/components/ui/button';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { DrawingDice } from '@/components/drawing-dice/drawing-dice';
import { WorksheetMaker } from '@/components/worksheets/worksheet-maker';
import studies from '@/demo.json';
import { Link } from '@/i18n/navigation';
import { tools, type Tool } from '@/lib/projects/workspace';

type Study = (typeof studies)[number];

const reference = (study: Study) => '/demo/' + study.id + '/reference.webp';

const StudyView = ({ study }: { study: Study }) => {
  const demo = useTranslations('demo');
  const studio = useTranslations('studio');
  const names = useTranslations('project.tools');
  const images = useTranslations('project.artifacts');
  const copy = study[useLocale() === 'es' ? 'es' : 'en'];
  const initial = tools.find((item) => item === study.tool) ?? 'grayscale';
  const [tool, select] = useState<Tool>(initial);
  const [levels, setLevels] = useState(study.levels);
  const [shadows, setShadows] = useState(study.shadows);
  const [opacity, setOpacity] = useState<Partial<Record<Tool, number>>>({});
  const strength = opacity[tool] ?? 100;
  const bands = tool === 'value_map' || tool === 'value_shapes';
  const suffix = bands ? '-' + levels : tool === 'outline' ? '-' + shadows : '';
  const url = '/demo/' + study.id + '/' + tool + suffix + '.webp';
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState<{
    url: string;
    photo: HTMLImageElement;
    plate: HTMLImageElement;
  }>();
  const [failed, setFailed] = useState('');
  const ready = loaded?.url === url && failed !== url;

  useEffect(() => {
    let current = true;
    const photo = new Image();
    const plate = new Image();
    photo.src = reference(study);
    plate.src = url;
    Promise.all([photo.decode(), plate.decode()])
      .then(() => {
        if (current) {
          setLoaded({ url, photo, plate });
          setFailed('');
        }
      })
      .catch(() => {
        if (current) setFailed(url);
      });
    return () => {
      current = false;
    };
  }, [study, url]);

  useLayoutEffect(() => {
    const view = canvas.current;
    if (!view || !loaded || loaded.url !== url) return;
    const { photo, plate } = loaded;
    const context = view.getContext('2d');
    if (!context) {
      setFailed(url);
      return;
    }
    if (view.width !== photo.naturalWidth || view.height !== photo.naturalHeight) {
      view.width = photo.naturalWidth;
      view.height = photo.naturalHeight;
    }
    context.globalAlpha = 1;
    context.drawImage(photo, 0, 0);
    context.globalAlpha = strength / 100;
    context.drawImage(plate, 0, 0, view.width, view.height);
  }, [loaded, url, strength]);

  const download = () => {
    canvas.current?.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = study.id + '-' + tool + '.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
  };

  return (
    <section className="grid items-start gap-6 md:grid-cols-[1fr_20rem]">
      <figure className="min-w-0 rounded-xl border bg-card p-3">
        {failed === url ? (
          <p role="alert">{images('failed')}</p>
        ) : !ready ? (
          <output>{images('loading')}</output>
        ) : null}
        {/* oxlint-disable jsx-a11y/prefer-tag-over-role -- The composited canvas is the accessible image. */}
        <canvas
          ref={canvas}
          role="img"
          aria-label={copy.title + ' · ' + names(tool)}
          hidden={!ready}
          className="max-h-[62dvh] w-full object-contain"
        />
        {/* oxlint-enable jsx-a11y/prefer-tag-over-role */}
        <figcaption className="mt-3 text-sm">
          {copy.prompt}{' '}
          <span className="block pt-2 text-xs text-muted-foreground">{study.credit}</span>
        </figcaption>
      </figure>
      <div className="grid gap-4 rounded-xl border bg-card p-5">
        <h2 className="text-xl font-semibold">{studio('tools')}</h2>
        <div className="flex flex-wrap gap-2">
          {tools
            .filter(
              (item) =>
                item === study.tool || (item !== 'perspective' && item !== 'head_construction'),
            )
            .map((item) => (
              <Button
                key={item}
                aria-pressed={item === tool}
                variant={item === tool ? 'default' : 'outline'}
                onClick={() => select(item)}
              >
                {names(item)}
              </Button>
            ))}
        </div>
        <p className="text-sm">
          {studio(tool)} {tool === study.tool ? demo('legend') : null}
        </p>
        {bands || tool === 'outline' ? (
          <label className="grid gap-2 text-sm">
            {studio(bands ? 'levels' : 'shadows')} · {bands ? levels : shadows}
            <input
              type="range"
              min={bands ? 2 : 10}
              max={bands ? 10 : 100}
              step={bands ? 1 : 5}
              value={bands ? levels : shadows}
              onChange={(event) => (bands ? setLevels : setShadows)(event.target.valueAsNumber)}
            />
          </label>
        ) : null}
        <label className="grid gap-2 text-sm">
          {studio('strength')} · {strength}%
          <input
            type="range"
            min={0}
            max={100}
            value={strength}
            onChange={(event) => setOpacity({ ...opacity, [tool]: event.target.valueAsNumber })}
          />
        </label>
        <Button disabled={!ready} onClick={download}>
          {images('download')}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            select(initial);
            setLevels(study.levels);
            setShadows(study.shadows);
            setOpacity({});
          }}
        >
          {demo('reset')}
        </Button>
      </div>
    </section>
  );
};

const ExamplePlan = ({ study }: { study: Study }) => {
  const demo = useTranslations('demo');
  const labels = useTranslations('project.plan');
  const { title, plan } = study[useLocale() === 'es' ? 'es' : 'en'];
  const minutes = plan.stages.reduce((total, stage) => total + stage.minutes, 0);
  return (
    <article data-print-plan id="example-plan" className="grid scroll-mt-6 gap-5 border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">
            {demo('plan')} · {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {plan.medium} · {labels('totalMinutes', { minutes })}
          </p>
        </div>
        <Button className="print:hidden" variant="outline" onClick={() => window.print()}>
          {labels('print')}
        </Button>
      </div>
      <figure className="hidden print:block">
        {/* oxlint-disable-next-line nextjs/no-img-element */}
        <img src={reference(study)} alt={title} className="max-h-56" />
        <figcaption className="text-xs">{study.credit}</figcaption>
      </figure>
      <p className="border-l-4 border-primary pl-4 text-lg">{plan.goal}</p>
      <div className="grid gap-5 md:grid-cols-2">
        <section>
          <h3 className="mb-2 font-semibold">{labels('assessmentTitle')}</h3>
          <p>{plan.assessment}</p>
        </section>
        <section>
          <h3 className="mb-2 font-semibold">{labels('materialsTitle')}</h3>
          <ul className="list-disc pl-5">
            {plan.materials.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </div>
      <h3 className="text-xl font-semibold">{labels('stagesTitle')}</h3>
      <ol className="grid gap-3">
        {plan.stages.map((stage, index) => (
          <li
            key={stage.title}
            className="space-y-2 rounded-xl border bg-card p-4 print:break-inside-avoid"
          >
            <h4 className="font-semibold">
              {index + 1}. {stage.title} · {labels('minutes', { minutes: stage.minutes })}
            </h4>
            <p>{stage.action}</p>
            <p className="text-sm">
              <strong>{labels('doneWhen')}</strong> · {stage.done}
            </p>
          </li>
        ))}
      </ol>
      <section className="print:break-inside-avoid">
        <h3 className="mb-2 text-xl font-semibold">{labels('selfCheckTitle')}</h3>
        <ul className="list-disc pl-5">
          {plan.checks.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </article>
  );
};

const sections = ['studies', 'worksheets', 'drawingDice'] as const;

export default function DemoPage() {
  const studio = useTranslations('studio');
  const [section, setSection] = useState<(typeof sections)[number]>('studies');
  const demo = useTranslations('demo');
  const locale = useLocale() === 'es' ? 'es' : 'en';
  const [active, setActive] = useState(0);
  return (
    <div className="w-full">
      <div className="mx-auto grid max-w-6xl gap-4 px-4 pt-6 sm:px-6 print:hidden">
        <nav aria-label={demo('nav')} className="flex flex-wrap gap-2">
          {sections.map((item) => (
            <Button
              key={item}
              variant={section === item ? 'default' : 'outline'}
              aria-pressed={section === item}
              onClick={() => setSection(item)}
            >
              {studio(item)}
            </Button>
          ))}
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/40 px-4 py-3 text-sm">
          <p className="max-w-3xl">{demo(section)}</p>
          <Link href="/" className="font-medium underline underline-offset-4">
            {demo('login')}
          </Link>
        </div>
      </div>
      {section === 'worksheets' && <WorksheetMaker demo />}
      {section === 'drawingDice' && <DrawingDice demo />}
      <div hidden={section !== 'studies'}>
        <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-6">
          <header>
            <h1 className="text-3xl font-semibold">{demo('title')}</h1>
            <p className="mt-2 text-muted-foreground">{demo('description')}</p>
          </header>
          <div className="flex flex-wrap items-center gap-3">
            {studies.map((study, index) => (
              <button
                key={study.id}
                aria-pressed={index === active}
                onClick={() => setActive(index)}
                className="flex items-center gap-3 rounded-lg border p-2 pr-4 font-medium hover:bg-muted aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary"
              >
                {/* oxlint-disable-next-line nextjs/no-img-element */}
                <img src={reference(study)} alt="" className="size-14 rounded object-cover" />
                {study[locale].title}
              </button>
            ))}
            <a href="#example-plan" className="text-sm font-medium underline underline-offset-4">
              {demo('viewPlan')}
            </a>
          </div>
          {studies.map((study, index) => (
            <div key={study.id} hidden={active !== index}>
              <StudyView study={study} />
            </div>
          ))}
          {section === 'studies' && <ExamplePlan study={studies[active]} />}
        </div>
      </div>
    </div>
  );
}
