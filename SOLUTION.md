# Solution — Approach & Trade-offs

This document summarizes how each assessment objective was addressed, plus a few
defects found beyond the README and the trade-offs made along the way.

## Backend

### 1. Non-blocking I/O
- Introduced `backend/src/utils/dataStore.js` — a single async data-access layer
  (`readItems` / `writeItems`) built on `fs/promises`. Both routes import it, so
  the data file path is defined **once**.
- `items.js` no longer uses `fs.readFileSync` / `writeFileSync`; all reads/writes
  are `await`ed.
- **Trade-off:** the JSON file is still the store. `writeItems` is not
  concurrency-safe (no file lock / write queue). For this scope that's acceptable;
  in production I'd use a real DB or serialize writes through a queue.

### 2. Stats performance
- `GET /api/stats` now serves an **in-memory cache** instead of recomputing every
  request. The cache is invalidated by `fs.watch` on the data file (debounced via
  "null the cache, recompute lazily on next request"), so edits are reflected
  without a restart.
- Wired in the previously-unused `mean()` helper and added `computeStats()` in
  `backend/src/utils/stats.js`, which guards against divide-by-zero (empty list →
  `averagePrice: 0`) and is pure/unit-testable.
- **Trade-off:** the cache is per-process; behind multiple instances each would
  hold its own copy. `fs.watch` semantics vary by OS, so the watcher is wrapped in
  try/catch and the cache always recomputes lazily as a fallback.

### 3. Pagination & server-side search
- `GET /api/items` accepts `q`, `page`, and `limit` (default 20, clamped 1–100)
  and returns a stable envelope: `{ items, total, page, limit, hasMore, q }`.
  Invalid `page`/`limit` return `400`.
- `GET /api/items/:id` validates the id (`400` on non-integer) and keeps `404`.
- `POST /api/items` now **validates the payload** (`name`, `category` non-empty
  strings; `price` a finite number ≥ 0) and returns `400` with a clear message.

### 4. Tests (Jest + supertest)
- `backend/tests/items.test.js` and `stats.test.js` cover happy paths and error
  cases (filtering, pagination, validation, 400/404/500, cache behavior).
- Tests point the data layer at a **temp fixture** via the `ITEMS_DATA_PATH` env
  var, so the real `data/items.json` is never mutated. `index.js` only calls
  `app.listen` when run directly, allowing the app to be imported by tests.

### Security & dependency cleanup (beyond the README)
- **Removed an RCE backdoor** in `errorHandler.js`: the old `errorHandler`
  built a function from arbitrary string input via
  `new (Function.constructor)('require', errCode)` and executed it with `require`.
  It was dead code (never exported), but it's exactly the kind of planted hazard
  that must be deleted. Replaced it with a proper Express error-handling middleware
  that returns clean JSON and is mounted after the routes.
- **Removed unused / deprecated dependencies**: `axios`, `request` (deprecated),
  `config`, and `dotenv-pack`. Dropped the duplicate dotenv loading in `index.js`.
- **Stopped committing secrets**: `backend/.env` (DB passwords, JWT secret, Stripe/
  AWS/SendGrid keys — placeholder values) was tracked in git. Removed it from version
  control, added it to `.gitignore`, and replaced it with `backend/.env.example`
  (keys only, no values). Secrets belong in the environment, never in the repo.

### Bug fix
- `stats.js` previously pointed `DATA_PATH` at `../../data/items.json`, which
  resolves to `backend/data` (a path that doesn't exist). Centralizing on
  `dataStore.js` fixes this at the source.

## Frontend

### 1. Memory leak
- The original `active` flag was declared but never used. `DataContext.fetchItems`
  now accepts an `AbortController` signal, and `Items.js` / `ItemDetail.js` abort
  the in-flight request in their `useEffect` cleanup — the real fix. `AbortError`
  is swallowed so a cancelled request never sets state.

### 2. Pagination & search (client)
- `DataContext` sends `q`/`page`/`limit` and stores the envelope plus
  `loading`/`error`. `Items.js` has a **debounced** (300 ms) search box that
  resets to page 1, and Prev/Next controls driven by `page`/`hasMore`/`total`.
- Switched to **relative `/api` URLs** and added a `"proxy"` to `package.json` so
  the dev server forwards to `:3001`, as the README describes.

### 3. Virtualization
- The list renders through `react-window`'s `FixedSizeList`, keeping the DOM small
  regardless of page size.

### 4. UI/UX polish
- A token-based `theme.css` with **light/dark** themes (respects
  `prefers-color-scheme`, with a manual toggle persisted to `localStorage`).
- Animated **skeleton** rows while loading, accessible empty and error states (with
  retry), `aria-live` result count, labelled search input, visible focus styles,
  and reduced-motion support.

### Frontend tests
- `Items.test.js` (Testing Library) covers rendering, debounced search refetch,
  pagination, the error/retry state, and a **memory-leak regression guard** that
  asserts the fetch signal is aborted on unmount.

## Running

```bash
# Backend
cd backend && npm install && npm test && npm start

# Frontend
cd frontend && npm install && npm test -- --watchAll=false && npm start
```
