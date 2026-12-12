import { createPipe } from '@bemedev/pipe-machine';

describe('createPipe: asynk', () => {
  describe('#13 => Asynk config', () => {
    test('#01 => success runs the then config', () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'maybeThrow',
        catch: { onError: 'recover' },
        then: 'after',
      }).define({
        actions: {
          maybeThrow: ctx => ({ value: ctx.value + 1 }),
          after: ctx => ({ value: ctx.value * 2 }),
          recover: () => ({ value: -1 }),
        },

        guards: { onError: () => true },
      });

      expect(fn(3)).toStrictEqual({ value: 8 });
    });

    test('#02 => sync throw runs the matching catch branch', () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'maybeThrow',
        catch: { onError: 'recover' },
      }).define({
        actions: {
          maybeThrow: () => {
            throw new Error('boom');
          },

          recover: ctx => ({ value: ctx.value - 1 }),
        },
        guards: { onError: () => true },
      });

      expect(fn(3)).toStrictEqual({ value: 2 });
    });

    test('#03 => async rejection runs the matching catch branch', async () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'maybeThrow',
        catch: { onError: 'recover' },
      }).define({
        actions: {
          maybeThrow: async () => {
            throw new Error('boom');
          },

          recover: async ctx => ({ value: ctx.value * 10 }),
        },

        guards: { onError: () => true },
      });

      expect(await fn(3)).toStrictEqual({ value: 30 });
    });

    test('#04 => unmatched catch rethrows', () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'maybeThrow',
        catch: { onError: 'recover' },
      }).define({
        actions: {
          maybeThrow: () => {
            throw new Error('boom');
          },

          recover: ctx => ({ value: ctx.value - 1 }),
        },

        guards: { onError: () => false },
      });

      expect(() => fn(3)).toThrow('boom');
    });

    test('#05 => then accepts a list of configs', () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'ok',
        catch: { onError: 'recover' },
        then: ['increment', 'double'],
      }).define({
        actions: {
          ok: ctx => ({ value: ctx.value + 1 }),
          increment: ctx => ({ value: ctx.value + 1 }),
          double: ctx => ({ value: ctx.value * 2 }),
          recover: () => ({ value: -1 }),
        },

        guards: { onError: () => true },
      });

      expect(fn(1)).toStrictEqual({ value: 6 });
    });

    test('#06 => catch accepts a list of configs', () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'boom',
        catch: { onError: ['recover', 'increment'] },
      }).define({
        actions: {
          boom: () => {
            throw new Error('boom');
          },

          recover: () => ({ value: 0 }),
          increment: ctx => ({ value: ctx.value + 1 }),
        },

        guards: { onError: () => true },
      });

      expect(fn(5)).toStrictEqual({ value: 1 });
    });
  });

  describe('#14 => Asynk nested condition configs', () => {
    test('#01 => then accepts a single Condition[] config', async () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'ok',
        catch: {},

        then: [
          { guard: 'positive', fn: 'increment' },
          { guard: 'negative', fn: 'decrement' },
        ],
      }).define({
        actions: {
          ok: async ctx => ({ value: ctx.value + 1 }),
          increment: ctx => ({ value: ctx.value + 1 }),
          decrement: ctx => ({ value: ctx.value - 1 }),
        },

        guards: { positive: ctx => ctx.value > 0, negative: ctx => ctx.value < 0 },
      });

      expect(await fn(1)).toStrictEqual({ value: 3 });
    });

    test('#02 => catch value can be a single Condition[] config', () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'boom',

        catch: {
          onError: [
            { guard: 'recoverable', fn: 'recover' },
            { guard: 'never', fn: 'fallback' },
          ],
        },
      }).define({
        actions: {
          boom: () => {
            throw new Error('boom');
          },

          recover: ctx => ({ value: ctx.value - 1 }),
          fallback: () => ({ value: 0 }),
        },

        guards: {
          onError: () => true,
          recoverable: ctx => ctx.value > 0,
          never: () => false,
        },
      });

      expect(fn(4)).toStrictEqual({ value: 3 });
    });
  });

  describe('#15 => async pipeline helpers', () => {
    const makeAsync = () =>
      createPipe((x: number) => ({ value: x }), {
        delay: 'zero',
        fn: 'increment',
      }).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
        delays: { zero: 0 },
      });

    test('#01 => build applies the selector to the async result', async () => {
      const build = makeAsync().build(ctx => ctx.value);
      expect(await build(4)).toBe(5);
    });

    test('#02 => describe on an async pipeline is chainable', async () => {
      const described = makeAsync().describe({
        actions: { increment: ['Adds one'] },
      });
      expect(await described(4)).toStrictEqual({ value: 5 });
    });

    test('#03 => define on an async pipeline merges implementations', async () => {
      const redefined = makeAsync().define({
        actions: { increment: ctx => ({ value: ctx.value + 2 }) },
      });
      expect(await redefined(4)).toStrictEqual({ value: 6 });
    });
  });

  describe('#16 => async Asynk paths', () => {
    test('#01 => async then config runs after the action', async () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'ok',
        catch: { onError: 'recover' },
        then: 'after',
      }).define({
        actions: {
          ok: async ctx => ({ value: ctx.value + 1 }),
          after: ctx => ({ value: ctx.value * 2 }),
          recover: ctx => ({ value: ctx.value - 1 }),
        },

        guards: { onError: () => true },
      });

      expect(await fn(2)).toStrictEqual({ value: 6 });
    });

    test('#02 => async catch skips a failing guard', async () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'boom',
        catch: { first: 'recover', second: 'fallback' },
      }).define({
        actions: {
          boom: async () => {
            throw new Error('boom');
          },

          recover: () => ({ value: -1 }),
          fallback: ctx => ({ value: ctx.value * 10 }),
        },

        guards: { first: () => false, second: () => true },
      });

      expect(await fn(3)).toStrictEqual({ value: 30 });
    });

    test('#03 => async unmatched catch rethrows', async () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'boom',
        catch: { onError: 'recover' },
      }).define({
        actions: {
          boom: async () => {
            throw new Error('boom');
          },

          recover: () => ({ value: -1 }),
        },

        guards: { onError: () => false },
      });

      await expect(fn(3)).rejects.toThrow('boom');
    });

    test('#04 => async action without then returns its result', async () => {
      const fn = createPipe((x: number) => ({ value: x }), {
        name: 'ok',
        catch: { onError: 'recover' },
      }).define({
        actions: {
          ok: async ctx => ({ value: ctx.value + 1 }),
          recover: () => ({ value: -1 }),
        },

        guards: { onError: () => true },
      });

      expect(await fn(2)).toStrictEqual({ value: 3 });
    });
  });

  describe('#17 => Asynk async detection', () => {
    const makeSync = () =>
      createPipe((x: number) => ({ value: x }), {
        name: 'step',
        catch: { onError: 'recover' },
        then: 'after',
      }).define({
        actions: {
          step: ctx => ({ value: ctx.value + 1 }),
          after: ctx => ({ value: ctx.value * 2 }),
          recover: () => ({ value: -1 }),
        },

        guards: { onError: () => true },
      });

    const makeDelayedThen = () =>
      createPipe((x: number) => ({ value: x }), {
        name: 'step',
        catch: { onError: 'recover' },
        then: { delay: 'zero', fn: 'after' },
      }).define({
        actions: {
          step: ctx => ({ value: ctx.value + 1 }),
          after: ctx => ({ value: ctx.value * 2 }),
          recover: () => ({ value: -1 }),
        },

        guards: { onError: () => true },
        delays: { zero: 0 },
      });

    const makeDelayedCatch = () =>
      createPipe((x: number) => ({ value: x }), {
        name: 'step',
        catch: { onError: { delay: 'zero', fn: 'recover' } },
      }).define({
        actions: {
          step: () => {
            throw new Error('boom');
          },

          recover: () => ({ value: -1 }),
        },

        guards: { onError: () => true },
        delays: { zero: 0 },
      });

    test('#01 => sync fn does not return a Promise', () => {
      expect(makeSync()(2)).not.toBeInstanceOf(Promise);
    });

    test('#02 => sync fn returns the computed context', () => {
      expect(makeSync()(2)).toStrictEqual({ value: 6 });
    });

    test('#03 => delayed then returns a Promise', () => {
      expect(makeDelayedThen()(2)).toBeInstanceOf(Promise);
    });

    test('#04 => delayed then runs after the action', async () => {
      expect(await makeDelayedThen()(2)).toStrictEqual({ value: 6 });
    });

    test('#05 => delayed catch returns a Promise', () => {
      expect(makeDelayedCatch()(2)).toBeInstanceOf(Promise);
    });

    test('#06 => delayed catch recovers', async () => {
      expect(await makeDelayedCatch()(2)).toStrictEqual({ value: -1 });
    });
  });
});
