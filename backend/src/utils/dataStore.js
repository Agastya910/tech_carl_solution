const fs = require('fs/promises');
const path = require('path');

// Single canonical path to the data file, shared by every route so the
// location is defined exactly once. Tests can point this at a temp fixture
// via the ITEMS_DATA_PATH env var so they never touch the real data file.
const DEFAULT_DATA_PATH = path.join(__dirname, '../../../data/items.json');

function getDataPath() {
  return process.env.ITEMS_DATA_PATH || DEFAULT_DATA_PATH;
}

// Read and parse the items array (non-blocking).
async function readItems() {
  const raw = await fs.readFile(getDataPath(), 'utf8');
  return JSON.parse(raw);
}

// Persist the items array (non-blocking, pretty-printed).
// Note: not concurrency-safe (no locking); acceptable for this assessment.
async function writeItems(items) {
  await fs.writeFile(getDataPath(), JSON.stringify(items, null, 2));
}

module.exports = { readItems, writeItems, getDataPath };
