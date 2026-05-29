const express = require('express');
const fs = require('fs');
const router = express.Router();
const { readItems, getDataPath } = require('../utils/dataStore');
const { computeStats } = require('../utils/stats');

// In-memory cache. Stats are recomputed only when the cache is empty (cold
// start) or after the data file changes — not on every request.
let cache = null;

async function getStats() {
  if (cache) return cache;
  const items = await readItems();
  cache = computeStats(items);
  return cache;
}

// Invalidate the cache whenever the underlying data file changes. fs.watch can
// emit multiple events per write, so we just null the cache and let the next
// request recompute lazily. Wrapped in try/catch so a missing file (e.g. in
// some test setups) never crashes the process.
let watcher = null;
function watchDataFile() {
  try {
    watcher = fs.watch(getDataPath(), () => {
      cache = null;
    });
  } catch (err) {
    // Non-fatal: cache simply won't auto-invalidate if watching fails.
    console.warn('stats: unable to watch data file:', err.message);
  }
}
watchDataFile();

// GET /api/stats
router.get('/', async (req, res, next) => {
  try {
    const stats = await getStats();
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
// Exposed for tests.
module.exports.getStats = getStats;
module.exports._invalidate = () => { cache = null; };
module.exports._closeWatcher = () => { if (watcher) watcher.close(); watcher = null; };
