import { z } from 'zod';

import type { RunResult } from '@/lib/runs/run-contract';

export const tools = [
  'grayscale',
  'value_map',
  'value_shapes',
  'outline',
  'perspective',
  'head_construction',
] as const;
export type Tool = (typeof tools)[number];
export const selectionSchema = z.strictObject({
  tools: z.array(z.enum(tools)).min(1).max(tools.length),
  levels: z.int().min(2).max(10),
  shadows: z.int().min(10).max(100),
  notes: z.string().max(4000),
});
export const workspaceSchema = selectionSchema.extend({
  tools: z.array(z.enum(tools)).max(tools.length),
  strength: z.partialRecord(z.enum(tools), z.int().min(10).max(100)),
  recommended: z.partialRecord(z.enum(tools), z.string().max(3000)),
});
export type Workspace = z.infer<typeof workspaceSchema>;

export const initialWorkspace = (result: RunResult): Workspace => {
  const selected = result.routing.manifest.selected;
  return {
    tools: selected.map((item) => item.tool),
    levels: 5,
    shadows: 45,
    notes: '',
    strength: {},
    recommended: Object.fromEntries(selected.map((item) => [item.tool, item.reason ?? ''])),
  };
};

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

export const projectName = (
  title: string | null | undefined,
  filename: string | null | undefined,
  fallback: string,
) => {
  const name =
    title?.trim() ||
    filename
      ?.replace(/\.[^.]+$/, '')
      .replace(/^pexels[-_]/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\d{5,}\b/g, '')
      .trim();
  return name && !/^(img|dsc|pxl|image|photo)(\s*\d*)?$/i.test(name)
    ? name.charAt(0).toUpperCase() + name.slice(1)
    : fallback;
};
