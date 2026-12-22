// @ts-check
/**
 * Mutation testing for the code that writes and reads a VietQR string. A
 * surviving mutant is a broken QR string, or a refused one, that the suite
 * would not notice.
 *
 *   npm run mutate
 *
 * @type {import('@stryker-mutator/api/core').PartialStrykerOptions}
 */
export default {
  testRunner: 'jest',
  // Every suite for every mutant: the round-trip specs reach the codec through
  // the builder and the decryptor, which `findRelatedTests` would not follow.
  jest: {enableFindRelatedTests: false},
  mutate: ['src/{tlv,schema,decryptor,builder}/**/*.ts', '!src/**/*.spec.ts', '!src/**/index.ts'],
  concurrency: 4,
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: {fileName: 'reports/mutation/index.html'},
  thresholds: {high: 90, low: 80, break: 75},
};
