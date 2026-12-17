export default {
  include: ['assembly'],
  entryFiles: ['assembly/engine.ts'],
  isolated: true,
  flags: '--noAssert',
  collectCoverage: false,
  temp: 'node_modules/.cache/as-test',
  output: 'node_modules/.cache/as-test',
};
