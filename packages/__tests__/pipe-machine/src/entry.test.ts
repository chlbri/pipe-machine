import { createPipe } from '@bemedev/pipe-machine';

describe('createPipe: entry', () => {
  describe('#01 => entry-only pipeline', () => {
    test('#01 => entry action produces context from params', () => {
      const fn = createPipe((x: number) => ({ value: x }));
      expect(fn(5)).toStrictEqual({ value: 5 });
    });

    test('#02 => entry with multiple params', () => {
      const fn = createPipe((value: number, name: string) => ({ value, name }));
      expect(fn(3, 'hi')).toStrictEqual({ value: 3, name: 'hi' });
    });

    test('#03 => entry with multiple params and build', () => {
      const fn = createPipe((value: number, name: string) => ({
        value,
        name,
      })).build(ctx => ctx.value);

      expect(fn(3, 'hi')).toStrictEqual(3);
    });
  });

  describe('#02 => plain action config (direct action)', () => {
    test('#01 => single plain action after entry', () => {
      const fn = createPipe((value: number) => ({ value }), 'increment').define({
        actions: { increment: ctx => ({ value: ctx.value + 1 }) },
      });

      expect(fn(4)).toStrictEqual({ value: 5 });
    });

    test('#02 => chained plain actions', () => {
      const fn = createPipe(
        (x: number) => ({ value: x }),
        'double',
        'increment',
      ).define({
        actions: {
          double: ctx => ({ value: ctx.value * 2 }),
          increment: ctx => ({ value: ctx.value + 1 }),
        },
      });

      expect(fn(3)).toStrictEqual({ value: 7 });
    });
  });

  test('#07 => entry function as first argument', () => {
    const fn = createPipe((value: number) => ({ value }));
    expect(fn(9)).toStrictEqual({ value: 9 });
  });
});
