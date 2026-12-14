import { Contrast, Layers, Shapes, PenTool, ScanFace, Grid3X3 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/navigation';
import type { Tool } from '@/lib/projects/workspace';

const icons = {
  grayscale: Contrast,
  value_map: Layers,
  value_shapes: Shapes,
  outline: PenTool,
  perspective: Grid3X3,
  head_construction: ScanFace,
};
const groups = {
  tones: ['grayscale', 'value_map'],
  shapes: ['value_shapes', 'outline'],
  structure: ['perspective', 'head_construction'],
} as const;

export const ToolCatalog = ({
  onSelect,
  face = true,
}: {
  onSelect?: (tool: Tool) => void;
  face?: boolean;
}) => {
  const studio = useTranslations('studio'),
    name = useTranslations('project.tools');
  return (
    <div className="grid gap-6">
      {Object.entries(groups).map(([group, list]) => (
        <section key={group}>
          <h2 className="mb-3 text-lg font-semibold">{studio(group)}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {list.map((tool) => {
              const Icon = icons[tool],
                unavailable = tool === 'head_construction' && !face;
              const content = (
                <>
                  <Icon aria-hidden className="text-primary" />
                  <span className="font-semibold">{name(tool)}</span>
                  <span className="text-sm text-muted-foreground">
                    {unavailable ? studio('noFace') : studio(tool)}
                  </span>
                </>
              );
              const style =
                'grid content-start gap-2 rounded-xl border bg-card p-5 text-left transition hover:border-primary disabled:opacity-60';
              return onSelect || unavailable ? (
                <button
                  type="button"
                  key={tool}
                  className={style}
                  disabled={unavailable}
                  onClick={() => onSelect?.(tool)}
                >
                  {content}
                </button>
              ) : (
                <Link key={tool} className={style} href={'/home?tool=' + tool}>
                  {content}
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
