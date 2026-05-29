const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { mean, computeStats } = require('../src/utils/stats');

describe('stats utils', () => {
  test('mean averages a numeric array', () => {
    expect(mean([2, 4, 6])).toBe(4);
  });

  test('mean returns 0 for an empty array (no divide-by-zero)', () => {
    expect(mean([])).toBe(0);
  });

  test('computeStats returns total and averagePrice', () => {
    const stats = computeStats([{ price: 10 }, { price: 20 }]);
    expect(stats).toEqual({ total: 2, averagePrice: 15 });
  });

  test('computeStats handles an empty list', () => {
    expect(computeStats([])).toEqual({ total: 0, averagePrice: 0 });
  });
});

describe('GET /api/stats (caching)', () => {
  let tmpFile;
  let app;
  let statsRouter;

  function load(data) {
    tmpFile = path.join(os.tmpdir(), `stats-test-${Date.now()}-${Math.random()}.json`);
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2));
    process.env.ITEMS_DATA_PATH = tmpFile;
    jest.resetModules();
    app = require('../src/index');
    statsRouter = require('../src/routes/stats');
  }

  afterEach(() => {
    if (statsRouter && statsRouter._closeWatcher) statsRouter._closeWatcher();
    jest.restoreAllMocks();
    if (tmpFile && fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    tmpFile = undefined;
    delete process.env.ITEMS_DATA_PATH;
  });

  test('returns correct stats', async () => {
    load([{ id: 1, price: 100 }, { id: 2, price: 300 }]);
    const res = await request(app).get('/api/stats');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ total: 2, averagePrice: 200 });
  });

  test('serves a cached value (no second file read) until invalidated', async () => {
    load([{ id: 1, price: 100 }]);
    // Spy on the shared fs/promises.readFile that dataStore calls, so we can
    // assert the file is read once across two requests, then again after an
    // explicit invalidation. (We don't mutate the file, so fs.watch stays
    // quiet and the test is deterministic.)
    const readFile = require('fs/promises').readFile;
    const spy = jest.spyOn(require('fs/promises'), 'readFile').mockImplementation(readFile);

    const first = await request(app).get('/api/stats');
    expect(first.body).toEqual({ total: 1, averagePrice: 100 });
    expect(spy).toHaveBeenCalledTimes(1);

    const second = await request(app).get('/api/stats');
    expect(second.body).toEqual({ total: 1, averagePrice: 100 });
    expect(spy).toHaveBeenCalledTimes(1); // served from cache, no new read

    statsRouter._invalidate(); // what fs.watch does on a real change
    const third = await request(app).get('/api/stats');
    expect(third.body).toEqual({ total: 1, averagePrice: 100 });
    expect(spy).toHaveBeenCalledTimes(2); // recomputed -> read again
  });
});
