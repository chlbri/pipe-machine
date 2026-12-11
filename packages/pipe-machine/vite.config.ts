import { defaultExclude, defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: [
      'src/**/*.ts',
      '!src/**/__tests__/**',
      '!src/**/*.test.ts',
      '!src/**/*.test-d.ts',
      '!src/**/*.built.test.ts',
      '!src/**/*.fixtures.ts',
      '!src/**/fixtures.ts',
      '!src/fixtures/**/*.ts',
    ],
    format: ['esm'],
    outDir: 'lib',
    root: 'src',
    unbundle: true,
    sourcemap: true,
    dts: true,
    clean: true,
    fixedExtension: false,
    nodeProtocol: 'strip',
    platform: 'node',
  },

  test: {
    name: '@bemedev/pipe-machine',
    globals: true,
    env: { NODE_ENV: 'test' },
    exclude: [...defaultExclude, '**/*.built.test.ts'],
    passWithNoTests: true,
  },

  run: {
    tasks: {
      pack: {
        command: 'vp pack',

        cache: {
          input: [
            'src/**',
            'vite.config.ts',
            'package.json',
            'tsconfig.json',
            '!**/*.gen.ts',
          ],
          output: ['lib/**'],
        },
      },
    },
  },
});
