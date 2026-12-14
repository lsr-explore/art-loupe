import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, it, vi } from 'vitest';

import messages from '../../../messages/en.json';
import { DrawingDice } from './drawing-dice';

const mount = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <DrawingDice username="artist" />
    </NextIntlClientProvider>,
  );
const change = (field: HTMLElement, value: string) =>
  fireEvent.change(field, { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

// @trace flow=practice.drawing-dice category=functionality
it('generates a draft, saves edits and rolls locally while retaining held faces', async () => {
  const faces = ['one', 'two', 'three', 'four', 'five', 'six'];
  const provider = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    Response.json({
      subject: faces,
      place: faces,
      light: faces,
      medium: faces,
      palette: faces,
      twist: faces,
    }),
  );
  const view = mount();
  change(screen.getByLabelText('Theme for AI dice'), 'Sea');
  expect(screen.getByText(messages.common.aiNotice)).toBeInTheDocument();
  click('Generate with AI');
  expect(await screen.findByLabelText('Set name')).toHaveValue('Sea');
  expect(localStorage.length).toBe(0);
  change(screen.getAllByRole('textbox', { name: 'Face 1' })[0], 'a seal');
  click('Save set');
  view.unmount();
  const { container } = mount();
  click('Subject: a seal');
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  click('Roll dice');
  expect(container.querySelector('[aria-live]')).toHaveTextContent(
    'Draw a seal six six. Use six with six. six.',
  );
  expect(container.querySelectorAll('[data-print-plan] li')).toHaveLength(36);
  expect(screen.getByRole('button', { name: 'Setting: six' })).toBeInTheDocument();
  expect(provider).toHaveBeenCalledTimes(1);
});

// @trace flow=practice.drawing-dice category=data
it('limits the library to ten sets while allowing updates and deletion', () => {
  mount();
  for (let index = 1; index <= 10; index++) {
    click('Customize');
    change(screen.getByLabelText('Set name'), 'Set ' + index);
    click('Save set');
  }
  expect(screen.getByRole('button', { name: 'Generate with AI' })).toBeDisabled();
  click('Customize');
  change(screen.getByLabelText('Set name'), 'Extra');
  click('Save set');
  expect(screen.getByRole('alert')).toHaveTextContent('All ten');
  change(screen.getByLabelText('Set name'), 'Set 10');
  click('Save set');
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  click('Delete set');
  expect(screen.getByRole('combobox')).toHaveAccessibleName('Saved sets (9/10)');
});

// @trace flow=practice.drawing-dice category=data
it('round-trips a set through JSON when storage is full and prevents duplicate names', async () => {
  mount();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota');
  });
  click('Customize');
  change(screen.getByLabelText('Set name'), 'Clouds');
  click('Save set');
  expect(screen.getByRole('alert')).toHaveTextContent('Download');
  expect(screen.getByRole('combobox')).toHaveValue('Clouds');
  const create = vi.fn((_blob: Blob) => 'blob:clouds');
  const revoke = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    },
  );
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  vi.useFakeTimers();
  click('Download JSON');
  const link = download.mock.contexts[0];
  expect.assert(link instanceof HTMLAnchorElement);
  expect(link.download).toBe('art-loupe-drawing-dice.json');
  expect(link.href).toBe('blob:clouds');
  vi.advanceTimersByTime(1000);
  expect(revoke).toHaveBeenCalledWith('blob:clouds');
  vi.useRealTimers();

  const blob = create.mock.calls[0][0];
  expect(blob.type).toBe('application/json');
  const picker = screen.getByLabelText('Import JSON');
  const open = vi.spyOn(picker, 'click');
  click('Import JSON');
  expect(open).toHaveBeenCalledOnce();
  fireEvent.change(picker, { target: { files: [new File([blob], link.download)] } });
  expect(await screen.findByLabelText('Set name')).toHaveValue('Clouds');
  expect(screen.getAllByLabelText(/^Face /)).toHaveLength(36);
  click('Save set');
  expect(screen.getByText(messages.dice.duplicate)).toHaveAttribute('role', 'alert');
  click('Cancel');
  expect(screen.getByRole('combobox')).toHaveValue('Clouds');
});

// @trace flow=practice.drawing-dice category=a11y
it('exposes each hold as a toggle with a stable accessible name', () => {
  mount();
  const name = 'Subject: a sleepy fox';
  const die = screen.getByRole('button', { name, pressed: false });
  click(name);
  expect(screen.getByRole('button', { name, pressed: true })).toBe(die);
  click(name);
  expect(screen.getByRole('button', { name, pressed: false })).toBe(die);
});

// @trace flow=practice.drawing-dice category=data
it.each(['{}', 'x'.repeat(16001)])(
  'rejects invalid imports without losing the current set #%#',
  async (text) => {
    mount();
    const input = screen.getByLabelText('Import JSON');
    fireEvent.change(input, { target: { files: [new File([text], 'set.json')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(messages.dice.invalid);
    expect(screen.getByRole('button', { name: 'Subject: a sleepy fox' })).toBeEnabled();
    expect(localStorage.length).toBe(0);
  },
);

// @trace flow=practice.drawing-dice category=functionality
it.each([
  [429, messages.dice.wait],
  [503, messages.dice.unavailable],
  [502, messages.dice.failed],
  [200, messages.dice.failed],
] as const)(
  'keeps manual editing available after a failed or invalid AI response (%i)',
  async (status, message) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({}, { status }));
    mount();
    change(screen.getByLabelText('Theme for AI dice'), 'Rain');
    click('Generate with AI');
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    click('Customize');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText('Set name')).toBeEnabled();
  },
);

// @trace flow=practice.drawing-dice category=functionality
it('prints the selected set and marks the rolled choice for each die', () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  const { container } = mount();
  click('Customize');
  change(screen.getByLabelText('Set name'), 'Harbor');
  change(screen.getAllByRole('textbox', { name: 'Face 1' })[0], 'a lighthouse');
  click('Save set');
  change(screen.getByRole('combobox'), '');
  expect(screen.getByRole('button', { name: 'Subject: a sleepy fox' })).toBeEnabled();
  change(screen.getByRole('combobox'), 'Harbor');
  click('Customize');
  click('Use original faces');
  expect(screen.getAllByRole('textbox', { name: 'Face 1' })[0]).toHaveValue('a sleepy fox');
  click('Cancel');
  click('Print / Save PDF');
  expect(print).toHaveBeenCalledOnce();
  const plan = container.querySelector('[data-print-plan]');
  expect(plan).toHaveTextContent('Harbor');
  expect(plan).toHaveTextContent('Draw a lighthouse');
  const choices = plan?.querySelectorAll('li.underline');
  expect(choices).toHaveLength(6);
  expect(choices?.[0]).toHaveTextContent('a lighthouse');
});
