module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  // Tests touch the filesystem; keep them serial to avoid cross-test races.
  maxWorkers: 1,
};
