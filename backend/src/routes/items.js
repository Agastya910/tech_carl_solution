const express = require('express');
const router = express.Router();
const { readItems, writeItems } = require('../utils/dataStore');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

// Parse a positive-integer query param. Returns the fallback when the value is
// absent; throws a 400 error when present but invalid / out of range.
function parsePositiveInt(value, { fallback, min = 1, max = Infinity, field }) {
  if (value === undefined) return fallback;
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    const err = new Error(
      `Invalid "${field}": expected an integer between ${min} and ${max === Infinity ? '∞' : max}`
    );
    err.status = 400;
    throw err;
  }
  return num;
}

// GET /api/items?q=&page=&limit=
// Server-side search + pagination, returning a stable envelope.
router.get('/', async (req, res, next) => {
  try {
    const { q } = req.query;
    const page = parsePositiveInt(req.query.page, { fallback: 1, field: 'page' });
    const limit = parsePositiveInt(req.query.limit, {
      fallback: DEFAULT_LIMIT,
      min: 1,
      max: MAX_LIMIT,
      field: 'limit',
    });

    let results = await readItems();

    if (q) {
      const needle = String(q).toLowerCase();
      results = results.filter(item => item.name.toLowerCase().includes(needle));
    }

    const total = results.length;
    const start = (page - 1) * limit;
    const items = results.slice(start, start + limit);

    res.json({
      items,
      total,
      page,
      limit,
      hasMore: start + items.length < total,
      q: q ? String(q) : '',
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/:id
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      const err = new Error('Invalid id: expected an integer');
      err.status = 400;
      throw err;
    }

    const data = await readItems();
    const item = data.find(i => i.id === id);
    if (!item) {
      const err = new Error('Item not found');
      err.status = 404;
      throw err;
    }
    res.json(item);
  } catch (err) {
    next(err);
  }
});

// Validate a POST payload. Returns an array of human-readable error strings.
function validateItem(body) {
  const errors = [];
  if (!body || typeof body !== 'object') {
    return ['Request body must be a JSON object'];
  }
  if (typeof body.name !== 'string' || body.name.trim() === '') {
    errors.push('"name" is required and must be a non-empty string');
  }
  if (typeof body.category !== 'string' || body.category.trim() === '') {
    errors.push('"category" is required and must be a non-empty string');
  }
  if (typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price < 0) {
    errors.push('"price" is required and must be a number >= 0');
  }
  return errors;
}

// POST /api/items
router.post('/', async (req, res, next) => {
  try {
    const errors = validateItem(req.body);
    if (errors.length) {
      const err = new Error(errors.join('; '));
      err.status = 400;
      throw err;
    }

    const data = await readItems();
    const item = {
      id: Date.now(),
      name: req.body.name.trim(),
      category: req.body.category.trim(),
      price: req.body.price,
    };
    data.push(item);
    await writeItems(data);
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
