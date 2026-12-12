import { assign, createPipe } from '@bemedev/pipe-machine';

describe('createPipe: assign', () => {
  describe('#06 => assign helper', () => {
    test('#01 => assign with path and action', () => {
      type Ctx = { value: number };
      const addOne = assign('value', (ctx: Ctx) => ctx.value + 1);
      const ctx: Ctx = { value: 4 };
      expect(addOne(ctx)).toStrictEqual({ value: 5 });
    });

    test('#02 => assign inside pipeline action', () => {
      const fn = createPipe((value: number) => ({ value }), 'bump').define({
        actions: { bump: assign('value', ctx => ctx.value + 100) },
      });

      expect(fn(1)).toStrictEqual({ value: 101 });
    });

    test('#03 => action can be redefined in pipeline', () => {
      const fn = createPipe((value: number) => ({ value }), 'bump').define({
        actions: { bump: assign('value', ctx => ctx.value + 100) },
      });

      const fn2 = fn.define({
        actions: { bump: assign('value', ctx => ctx.value * 2) },
      });

      expect(fn2(1)).toStrictEqual({ value: 2 });
    });
  });

  describe('#08 => assign with level-3 nested paths', () => {
    type Deep3Ctx = { user: { profile: { score: number } } };

    test('#01 => assign via dot path at depth 3', () => {
      const bump = assign(
        'user.profile.score',
        (ctx: Deep3Ctx) => ctx.user.profile.score + 1,
      );

      const ctx: Deep3Ctx = { user: { profile: { score: 10 } } };
      expect(bump(ctx)).toStrictEqual({ user: { profile: { score: 11 } } });
    });

    test('#02 => assign via dot path preserves sibling keys at every level', () => {
      type RichCtx = {
        user: { profile: { score: number; rank: string }; active: boolean };
      };

      const bump = assign(
        'user.profile.score',
        (ctx: RichCtx) => ctx.user.profile.score * 2,
      );

      const ctx = { user: { profile: { score: 5, rank: 'gold' }, active: true } };

      expect(bump(ctx)).toStrictEqual({
        user: { profile: { score: 10, rank: 'gold' }, active: true },
      });
    });

    test('#03 => assign via dot path inside pipeline action at depth 3', () => {
      const fn = createPipe(
        (x: number) => ({ user: { profile: { score: x } } }),
        'levelUp',
      ).define({
        actions: {
          levelUp: assign('user.profile.score', ctx => ctx.user.profile.score + 100),
        },
      });

      expect(fn(7)).toStrictEqual({ user: { profile: { score: 107 } } });
    });
  });
});
