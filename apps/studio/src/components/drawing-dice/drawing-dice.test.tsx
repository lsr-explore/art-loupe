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
it('keeps the edited set downloadable when storage is full', () => {
  mount();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota');
  });
  click('Customize');
  change(screen.getByLabelText('Set name'), 'Clouds');
  click('Save set');
  expect(screen.getByRole('alert')).toHaveTextContent('Download');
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
