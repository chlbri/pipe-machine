import { defineProject } from 'vite-plus';

export default defineProject({
  resolve: { tsconfigPaths: true },

  test: {
    name: 'pipe-machine',
    bail: 100,
    maxConcurrency: 100,
    env: { NODE_ENV: 'test' },
    globals: true,
  },
});
