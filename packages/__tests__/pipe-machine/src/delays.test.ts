import { createPipe } from '@bemedev/pipe-machine';

describe('createPipe: delays', () => {
  test('#05 => Delayed config', async () => {
    const fn = createPipe((x: number) => ({ value: x }), {
      delay: 'shortDelay',
      fn: 'increment',
    }).define({
      actions: { increment: ctx => ({ value: ctx.value + 1 }) },
      delays: { shortDelay: ctx => ctx.value },
    });

    expect(await fn(7)).toStrictEqual({ value: 8 });
  });

  test('#06 => Delayed config with a numeric delay', async () => {
    const fn = createPipe((x: number) => ({ value: x }), {
      delay: 'shortDelay',
      fn: 'increment',
    }).define({
      actions: { increment: ctx => ({ value: ctx.value + 1 }) },
      delays: { shortDelay: 0 },
    });

    expect(await fn(7)).toStrictEqual({ value: 8 });
  });
});
