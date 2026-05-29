// Arithmetic mean of a numeric array. Returns 0 for an empty array so callers
// never have to guard against divide-by-zero / NaN.
function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

// Compute the stats payload for a list of items. Pure + synchronous so it is
// trivially unit-testable in isolation from the route/cache layer.
function computeStats(items) {
  return {
    total: items.length,
    averagePrice: mean(items.map(item => item.price)),
  };
}

module.exports = { mean, computeStats };
