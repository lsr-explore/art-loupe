import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, it, vi } from 'vitest';

import messages from '../../../../messages/en.json';
import DrawingDicePage from './page';

const getSession = vi.hoisted(() => vi.fn());
vi.mock('@artloupe/auth/server', () => ({ getSession }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// @trace flow=practice.drawing-dice category=privacy
it('keeps saved dice separate for artists sharing a browser', async () => {
  const open = async (username: string) => {
    getSession.mockResolvedValueOnce({ username });
    return render(
      <NextIntlClientProvider locale="en" messages={messages}>
        {await DrawingDicePage()}
      </NextIntlClientProvider>,
    );
  };

  const first = await open('alex');
  fireEvent.click(screen.getByRole('button', { name: 'Customize' }));
  fireEvent.change(screen.getByLabelText('Set name'), { target: { value: 'My garden' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save set' }));
  first.unmount();

  const second = await open('sam');
  expect(screen.getByRole('combobox')).toHaveAccessibleName('Saved sets (0/10)');
  expect(screen.queryByRole('option', { name: 'My garden' })).toBeNull();
  second.unmount();

  await open('alex');
  expect(screen.getByRole('combobox')).toHaveValue('My garden');
});

// @trace flow=platform.auth category=security
it('does not render a dice library without a session', async () => {
  getSession.mockResolvedValueOnce(null);
  expect(await DrawingDicePage()).toBeNull();
});
