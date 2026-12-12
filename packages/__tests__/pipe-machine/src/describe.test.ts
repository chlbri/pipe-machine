import { createPipe } from '@bemedev/pipe-machine';

describe('createPipe: describe', () => {
  describe('#12 => describe method', () => {
    test('#01 => chainable before define', () => {
      const fn = createPipe((x: number) => ({ value: x }), 'increment')
        .describe({ actions: { increment: ['Adds one to the value'] } })
        .define({ actions: { increment: ctx => ({ value: ctx.value + 1 }) } });

      expect(fn(1)).toStrictEqual({ value: 2 });
    });

    test('#02 => chainable after define', () => {
      const fn = createPipe((x: number) => ({ value: x }), 'increment')
        .define({ actions: { increment: ctx => ({ value: ctx.value + 1 }) } })
        .describe({ actions: { increment: ['Adds one to the value'] } });

      expect(fn(1)).toStrictEqual({ value: 2 });
    });
  });
});
