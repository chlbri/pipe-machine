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
});
