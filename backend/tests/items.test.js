const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');

// Sample data used by most tests.
const SAMPLE = [
  { id: 1, name: 'Laptop Pro', category: 'Electronics', price: 2499 },
  { id: 2, name: 'Noise Cancelling Headphones', category: 'Electronics', price: 399 },
  { id: 3, name: 'Ultra-Wide Monitor', category: 'Electronics', price: 999 },
  { id: 4, name: 'Ergonomic Chair', category: 'Furniture', price: 799 },
  { id: 5, name: 'Standing Desk', category: 'Furniture', price: 1199 },
];

let tmpFile;
let app;

// Write a fresh temp fixture and (re)load the app pointing at it. Done per-test
// so the real data/items.json is never touched and tests stay isolated.
function loadApp(data = SAMPLE) {
  tmpFile = path.join(os.tmpdir(), `items-test-${Date.now()}-${Math.random()}.json`);
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2));
  process.env.ITEMS_DATA_PATH = tmpFile;
  jest.resetModules();
  app = require('../src/index');
}

afterEach(() => {
  // Close the stats file watcher opened during app load so Jest can exit.
  try {
    require('../src/routes/stats')._closeWatcher();
  } catch {
    /* module may not be loaded in some cases */
  }
  if (tmpFile && fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  tmpFile = undefined;
  delete process.env.ITEMS_DATA_PATH;
});

describe('GET /api/items', () => {
  test('returns paginated envelope (happy path)', async () => {
    loadApp();
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 5, page: 1, limit: 20, hasMore: false, q: '' });
    expect(res.body.items).toHaveLength(5);
  });

  test('filters by q (case-insensitive substring on name)', async () => {
    loadApp();
    const res = await request(app).get('/api/items?q=lap');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items[0].name).toBe('Laptop Pro');
  });

  test('paginates with page + limit and reports hasMore', async () => {
    loadApp();
    const page1 = await request(app).get('/api/items?page=1&limit=2');
    expect(page1.body.items.map(i => i.id)).toEqual([1, 2]);
    expect(page1.body.hasMore).toBe(true);

    const page3 = await request(app).get('/api/items?page=3&limit=2');
    expect(page3.body.items.map(i => i.id)).toEqual([5]);
    expect(page3.body.hasMore).toBe(false);
  });

  test('rejects invalid page with 400', async () => {
    loadApp();
    const res = await request(app).get('/api/items?page=0');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/page/i);
  });

  test('rejects out-of-range limit with 400', async () => {
    loadApp();
    const res = await request(app).get('/api/items?limit=9999');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/limit/i);
  });

  test('returns 500 when the data file is missing', async () => {
    loadApp();
    fs.unlinkSync(tmpFile); // remove file after app loaded
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(500);
    tmpFile = undefined; // already deleted
  });
});

describe('GET /api/items/:id', () => {
  test('returns the item when found', async () => {
    loadApp();
    const res = await request(app).get('/api/items/3');
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Ultra-Wide Monitor');
  });

  test('returns 404 when not found', async () => {
    loadApp();
    const res = await request(app).get('/api/items/999');
    expect(res.status).toBe(404);
  });

  test('returns 400 for a non-numeric id', async () => {
    loadApp();
    const res = await request(app).get('/api/items/abc');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/items', () => {
  test('creates a valid item and persists it', async () => {
    loadApp();
    const res = await request(app)
      .post('/api/items')
      .send({ name: 'Webcam', category: 'Electronics', price: 120 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Webcam', category: 'Electronics', price: 120 });
    expect(typeof res.body.id).toBe('number');

    // Confirm it was written to disk.
    const persisted = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
    expect(persisted.some(i => i.name === 'Webcam')).toBe(true);
  });

  test('rejects missing fields with 400', async () => {
    loadApp();
    const res = await request(app).post('/api/items').send({ name: 'Incomplete' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/category|price/i);
  });

  test('rejects a negative price with 400', async () => {
    loadApp();
    const res = await request(app)
      .post('/api/items')
      .send({ name: 'Bad', category: 'X', price: -5 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/price/i);
  });
});
