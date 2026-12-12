import { assign, createPipe } from '@bemedev/pipe-machine';

describe('createPipe: conditions', () => {
  describe('#03 => Condition[] — conditional branches', () => {
    describe('#01 => first matching condition is executed', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [
          { guard: 'isPositive', fn: 'increment' },
          { guard: 'isNegative', fn: 'decrement' },
        ],
      ).define({
        actions: {
          increment: ctx => ({ value: ctx.value + 1 }),
          decrement: ctx => ({ value: ctx.value - 1 }),
        },

        guards: {
          isPositive: ctx => ctx.value > 0,
          isNegative: ctx => ctx.value < 0,
        },
      });

      test('#01 => positive value increments', () => {
        expect(fn(5)).toStrictEqual({ value: 6 });
      });

      test('#02 => negative value decrements', () => {
        expect(fn(-3)).toStrictEqual({ value: -4 });
      });
    });

    test('#02 => no condition matches returns context unchanged', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [{ guard: 'isPositive', fn: 'increment' }],
      ).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
        guards: { isPositive: ctx => ctx.value > 0 },
      });

      expect(fn(0)).toStrictEqual({ value: 0 });
    });

    test('#03 => boolean guard literal', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [{ guard: 'always', fn: 'increment' }],
      ).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
        guards: { always: true },
      });

      expect(fn(10)).toStrictEqual({ value: 11 });
    });

    test('#04 => boolean guard literal #2', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [{ guard: 'always', fn: 'increment' }],
      ).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
        guards: { always: true },
      });

      expect(fn(10)).toStrictEqual({ value: 11 });
    });
  });

  describe('#04 => and/or guard composition', () => {
    describe('#01 => and guard: all must pass', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [{ guard: { and: ['isPositive', 'isSmall'] }, fn: 'increment' }],
      ).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
        guards: { isPositive: ctx => ctx.value > 0, isSmall: ctx => ctx.value < 10 },
      });

      test('#01 => both pass', () => {
        expect(fn(5)).toStrictEqual({ value: 6 });
      });

      test('#02 => isSmall fails', () => {
        expect(fn(15)).toStrictEqual({ value: 15 });
      });

      test('#03 => isPositive fails', () => {
        expect(fn(-1)).toStrictEqual({ value: -1 });
      });
    });

    describe('#02 => or guard: at least one must pass', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [{ guard: { or: ['isZero', 'isLarge'] }, fn: 'increment' }],
      ).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
        guards: { isZero: ctx => ctx.value === 0, isLarge: ctx => ctx.value >= 100 },
      });

      test('#01 => first guard passes', () => {
        expect(fn(0)).toStrictEqual({ value: 1 });
      });

      test('#02 => second guard passes', () => {
        expect(fn(100)).toStrictEqual({ value: 101 });
      });

      test('#03 => neither guard passes', () => {
        expect(fn(5)).toStrictEqual({ value: 5 });
      });
    });

    describe('#03 => deeply nested and/or guards (level 4)', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [
          {
            guard: {
              and: [
                'isPositive',

                {
                  or: ['isLarge', { and: ['isOdd', { or: ['isSmall', 'isZero'] }] }],
                },
              ],
            },

            fn: 'increment',
          },
        ],
      ).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
        guards: {
          isPositive: ctx => ctx.value > 0,
          isLarge: ctx => ctx.value >= 100,
          isOdd: ctx => ctx.value % 2 !== 0,
          isSmall: ctx => ctx.value < 10,
          isZero: ctx => ctx.value === 0,
        },
      });

      test('#01 => matches through all four levels', () => {
        expect(fn(5)).toStrictEqual({ value: 6 });
      });

      test('#02 => matches through the or branch at level 2', () => {
        expect(fn(101)).toStrictEqual({ value: 102 });
      });

      test('#03 => fails at the inner or at level 4', () => {
        expect(fn(6)).toStrictEqual({ value: 6 });
      });

      test('#04 => fails the root and', () => {
        expect(fn(-1)).toStrictEqual({ value: -1 });
      });

      test('#05 => zero fails the root and even though it is zero', () => {
        expect(fn(0)).toStrictEqual({ value: 0 });
      });
    });

    describe('#04 => deeply nested and/or guards (level 5, or root)', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [
          {
            guard: {
              or: [
                'isZero',

                {
                  and: [
                    'isPositive',

                    {
                      or: [
                        'isLarge',
                        { and: ['isOdd', { or: ['isSmall', 'isNegative'] }] },
                      ],
                    },
                  ],
                },
              ],
            },

            fn: 'increment',
          },
        ],
      ).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
        guards: {
          isZero: ctx => ctx.value === 0,
          isPositive: ctx => ctx.value > 0,
          isLarge: ctx => ctx.value >= 100,
          isOdd: ctx => ctx.value % 2 !== 0,
          isSmall: ctx => ctx.value < 10,
          isNegative: ctx => ctx.value < 0,
        },
      });

      test('#01 => matches via the root or first branch', () => {
        expect(fn(0)).toStrictEqual({ value: 1 });
      });

      test('#02 => matches through all five levels', () => {
        expect(fn(5)).toStrictEqual({ value: 6 });
      });

      test('#03 => matches via the large or branch', () => {
        expect(fn(100)).toStrictEqual({ value: 101 });
      });

      test('#04 => fails at the inner or at level 5', () => {
        expect(fn(11)).toStrictEqual({ value: 11 });
      });

      test('#05 => fails when positive but even and not large', () => {
        expect(fn(6)).toStrictEqual({ value: 6 });
      });

      test('#06 => fails the root or for a negative value', () => {
        expect(fn(-3)).toStrictEqual({ value: -3 });
      });
    });
  });

  describe('#09 => guard as array of guards', () => {
    test('#01 => array guard with all guards passing executes action', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [{ guard: ['isPositive', 'isSmall'], fn: 'increment' }],
      ).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
        guards: { isPositive: ctx => ctx.value > 0, isSmall: ctx => ctx.value < 10 },
      });

      expect(fn(5)).toStrictEqual({ value: 6 });
    });

    describe('#02 => array guard with first guard failing skips action', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [{ guard: ['isPositive', 'isSmall'], fn: 'increment' }],
      ).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
        guards: { isPositive: ctx => ctx.value > 0, isSmall: ctx => ctx.value < 10 },
      });

      const fn2 = fn
        .define({ actions: { increment: assign('value', ctx => ctx.value + 2) } })
        .build(ctx => ctx.value);

      test('#01 => negative value does not increment', () => {
        expect(fn(-3)).toStrictEqual({ value: -3 });
      });

      test('#02 => positive and small value increments', () => {
        expect(fn(1)).toStrictEqual({ value: 2 });
      });

      test('#03 => fn2 with negative value does not increment', () => {
        expect(fn2(-3)).toBe(-3);
      });

      test('#04 => fn2 with positive and small value increments by 2', () => {
        expect(fn2(1)).toBe(3);
      });

      test('#05 => fn2 with large value does not increment', () => {
        expect(fn2(11)).toBe(11);
      });
    });

    test('#03 => array guard with second guard failing skips action', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [{ guard: ['isPositive', 'isSmall'], fn: 'increment' }],
      ).define({
        actions: { increment: ({ value }) => ({ value: value + 1 }) },

        guards: {
          isPositive: ({ value }) => value > 0,
          isSmall: ({ value }) => value < 10,
        },
      });

      expect(fn(15)).toStrictEqual({ value: 15 });
    });

    describe('#04 => array guard with three guards', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        [{ guard: ['isPositive', 'isSmall', 'isOdd'], fn: 'increment' }],
      ).define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },

        guards: {
          isPositive: ({ value }) => value > 0,
          isSmall: ({ value }) => value < 10,
          isOdd: ({ value }) => value % 2 !== 0,
        },
      });

      test('#01 => odd value increments', () => {
        expect(fn(3)).toStrictEqual({ value: 4 });
      });

      test('#02 => even value does not increment', () => {
        expect(fn(4)).toStrictEqual({ value: 4 });
      });
    });
  });

  describe('#10 => nested delay inside a condition forces async', () => {
    const fn = createPipe(
      (x: number) => ({ value: x }),
      [{ guard: 'always', fn: { delay: 'zero', fn: 'increment' } }],
    ).define({
      actions: { increment: ctx => ({ value: ctx.value + 1 }) },
      guards: { always: true },
      delays: { zero: 0 },
    });

    test('#01 => returns a Promise', () => expect(fn(1)).toBeInstanceOf(Promise));

    test('#02 => runs the delayed action', async () => {
      expect(await fn(1)).toStrictEqual({ value: 2 });
    });
  });

  describe('#11 => conditions in an async pipeline', () => {
    const makeAsync = () =>
      createPipe((x: number) => ({ value: x }), { delay: 'zero', fn: 'noop' }, [
        { guard: 'positive', fn: 'increment' },
        { guard: 'negative', fn: 'decrement' },
      ]).define({
        actions: {
          noop: ctx => ctx,
          increment: ctx => ({ value: ctx.value + 1 }),
          decrement: ctx => ({ value: ctx.value - 1 }),
        },

        guards: { positive: ctx => ctx.value > 0, negative: ctx => ctx.value < 0 },
        delays: { zero: 0 },
      });

    test('#01 => matching async branch runs', async () => {
      expect(await makeAsync()(5)).toStrictEqual({ value: 6 });
    });

    test('#02 => no matching async branch returns context', async () => {
      expect(await makeAsync()(0)).toStrictEqual({ value: 0 });
    });
  });
});
