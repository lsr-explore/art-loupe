import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { expect, it, vi } from 'vitest';

import { initialWorkspace } from '@/lib/projects/workspace';
import { PLANNED_RUN_RESULT, PROJECT_ID } from '@/lib/runs/run-events.fixtures';

import messages from '../../../messages/en.json';
import { StudyEditor } from './study-editor';

const renderEditor = () => {
  const close = vi.fn();
  const apply = vi.fn(async () => true);
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <StudyEditor
        projectId={PROJECT_ID}
        tool="value_map"
        workspace={initialWorkspace(PLANNED_RUN_RESULT)}
        result={PLANNED_RUN_RESULT}
        close={close}
        apply={apply}
      />
    </NextIntlClientProvider>,
  );
  return { close, apply };
};

// @trace flow=analysis.deterministic-studies category=a11y
it('moves focus to the heading that names the study editor', () => {
  renderEditor();
  const region = screen.getByRole('region', { name: 'Value map' });
  const heading = screen.getByRole('heading', { name: 'Value map' });
  expect(region).toContainElement(heading);
  expect(heading).toHaveFocus();
});

// @trace flow=analysis.deterministic-studies category=functionality
it('closes the inline editor without saving its draft', () => {
  const { close, apply } = renderEditor();
  fireEvent.click(screen.getByRole('button', { name: 'Close study' }));
  expect(close).toHaveBeenCalledOnce();
  expect(apply).not.toHaveBeenCalled();
});

// @trace flow=analysis.deterministic-studies category=functionality
it('saves a loaded study and closes the editor', async () => {
  const { close, apply } = renderEditor();
  const save = screen.getByRole('button', { name: 'Save study' });
  expect(save).toBeDisabled();
  fireEvent.load(screen.getByRole('img', { name: 'Value map' }));
  fireEvent.click(save);

  expect(apply).toHaveBeenCalledWith(initialWorkspace(PLANNED_RUN_RESULT));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
});
