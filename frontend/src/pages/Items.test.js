import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DataProvider } from '../state/DataContext';
import Items from './Items';

function envelope(items, overrides = {}) {
  return {
    items,
    total: items.length,
    page: 1,
    limit: 20,
    hasMore: false,
    q: '',
    ...overrides,
  };
}

function renderItems() {
  return render(
    <MemoryRouter>
      <DataProvider>
        <Items />
      </DataProvider>
    </MemoryRouter>
  );
}

// Helper to read the `q`/`page` of a recorded fetch call.
function urlOf(call) {
  return call[0];
}

afterEach(() => {
  jest.restoreAllMocks();
});

test('renders items returned by the API', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => envelope([{ id: 1, name: 'Laptop Pro', category: 'Electronics', price: 2499 }]),
  });

  renderItems();

  expect(await screen.findByText('Laptop Pro')).toBeInTheDocument();
});

test('typing in the search box triggers a debounced refetch with q', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => envelope([]),
  });

  renderItems();

  // Initial fetch (no query).
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());

  await userEvent.type(screen.getByRole('searchbox'), 'desk');

  await waitFor(() => {
    const last = global.fetch.mock.calls[global.fetch.mock.calls.length - 1];
    expect(urlOf(last)).toContain('q=desk');
  });
});

test('Next button requests the following page', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () =>
      envelope([{ id: 1, name: 'Item One', category: 'X', price: 1 }], { total: 40, hasMore: true }),
  });

  renderItems();

  const next = await screen.findByRole('button', { name: /next/i });
  await userEvent.click(next);

  await waitFor(() => {
    const last = global.fetch.mock.calls[global.fetch.mock.calls.length - 1];
    expect(urlOf(last)).toContain('page=2');
  });
});

test('shows an error state with retry when the request fails', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500 });

  renderItems();

  expect(await screen.findByRole('alert')).toHaveTextContent(/couldn’t load items/i);
  expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
});

test('aborts the in-flight request on unmount (no leak)', async () => {
  let capturedSignal;
  global.fetch = jest.fn((url, opts) => {
    capturedSignal = opts.signal;
    // Never resolves: simulates a slow request still pending at unmount.
    return new Promise(() => {});
  });

  const { unmount } = renderItems();
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());

  expect(capturedSignal.aborted).toBe(false);
  unmount();
  expect(capturedSignal.aborted).toBe(true);
});
