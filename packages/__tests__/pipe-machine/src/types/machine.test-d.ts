import type {
  MachineDefineInput,
  MachineDescribeInput,
} from '@bemedev/pipe-machine';
import { createPipe } from '@bemedev/pipe-machine';

type Ctx = { value: number };

// --- MachineDefineInput ---------------------------------------------------

type Define = MachineDefineInput<'g', 'inc', 'd', Ctx>;

expectTypeOf<Define['actions']['inc']>().toEqualTypeOf<
  (ctx: Ctx) => Ctx | Promise<Ctx>
>();
expectTypeOf<Define['guards']['g']>().toEqualTypeOf<
  ((ctx: Ctx) => boolean) | boolean
>();
expectTypeOf<Define['delays']['d']>().toEqualTypeOf<
  number | ((ctx: Ctx) => number)
>();

// --- MachineDescribeInput -------------------------------------------------

type Describe = MachineDescribeInput<'g', 'inc', 'd'>;

expectTypeOf<Describe['actions']>().toEqualTypeOf<
  Partial<Record<'inc', string[]>> | undefined
>();
expectTypeOf<Describe['guards']>().toEqualTypeOf<
  Partial<Record<'g', string[]>> | undefined
>();
expectTypeOf<Describe['delays']>().toEqualTypeOf<
  Partial<Record<'d', string[]>> | undefined
>();

// --- createPipe: sync -----------------------------------------------------

const sync = createPipe((x: number) => ({ value: x }), 'inc').define({
  actions: { inc: ctx => ({ value: ctx.value + 1 }) },
});

type SyncReturn = ReturnType<typeof sync>;
expectTypeOf<SyncReturn>().toEqualTypeOf<Ctx>();
expectTypeOf<Ctx>().toEqualTypeOf<SyncReturn>();

const syncBuilt = sync.build(ctx => ctx.value);
type SyncBuiltReturn = ReturnType<typeof syncBuilt>;
expectTypeOf<SyncBuiltReturn>().toEqualTypeOf<number>();

// --- createPipe: entry function must not be async -------------------------

// @ts-expect-error the entry function must never return a Promise
createPipe(async (x: number) => ({ value: x }), 'inc');

// --- createPipe: async action --------------------------------------------

const asyncAction = createPipe((x: number) => ({ value: x }), 'inc').define({
  actions: { inc: async ctx => ({ value: ctx.value + 1 }) },
});

type AsyncActionReturn = ReturnType<typeof asyncAction>;
expectTypeOf<AsyncActionReturn>().toEqualTypeOf<Promise<Ctx>>();
expectTypeOf<Promise<Ctx>>().toEqualTypeOf<AsyncActionReturn>();

// --- createPipe: delay forces async --------------------------------------

const delayed = createPipe((x: number) => ({ value: x }), {
  delay: 'd',
  fn: 'inc',
}).define({ actions: { inc: ctx => ({ value: ctx.value + 1 }) }, delays: { d: 1 } });

type DelayedReturn = ReturnType<typeof delayed>;
expectTypeOf<DelayedReturn>().toEqualTypeOf<Promise<Ctx>>();
expectTypeOf<Promise<Ctx>>().toEqualTypeOf<DelayedReturn>();

// --- createPipe: describe stays chainable --------------------------------

const described = createPipe((x: number) => ({ value: x }), 'inc').describe({
  actions: { inc: ['increment'] },
});

const describedDefined = described.define({
  actions: { inc: ctx => ({ value: ctx.value + 1 }) },
});

type DescribedDefinedReturn = ReturnType<typeof describedDefined>;
expectTypeOf<DescribedDefinedReturn>().toEqualTypeOf<Ctx>();
expectTypeOf<Ctx>().toEqualTypeOf<DescribedDefinedReturn>();

// --- invalid tokens are rejected -----------------------------------------

createPipe((x: number) => ({ value: x }), 'inc').define({
  actions: {
    inc: ctx => ctx,
    // @ts-expect-error `other` is not a known action token
    other: ctx => ctx,
  },
});

createPipe((x: number) => ({ value: x }), [{ guard: 'g', fn: 'inc' }]).define({
  actions: { inc: ctx => ctx },
  guards: {
    // @ts-expect-error a guard must return a boolean
    g: () => 'nope',
  },
});

// --- createPipe: throwing action stays sync (return type `never`) ---------

const throwing = createPipe((x: number) => ({ value: x }), 'boom').define({
  actions: {
    boom: () => {
      throw new Error('boom');
    },
  },
});

type ThrowingReturn = ReturnType<typeof throwing>;
expectTypeOf<ThrowingReturn>().toEqualTypeOf<Ctx>();
expectTypeOf<Ctx>().toEqualTypeOf<ThrowingReturn>();

const asynkListCatch = createPipe((x: number) => ({ value: x }), {
  name: 'boom',
  catch: { onError: ['recover', 'increment'] },
}).define({
  actions: {
    boom: () => {
      throw new Error('boom');
    },
    recover: () => ({ value: 0 }),
    increment: (ctx: Ctx) => ({ value: ctx.value + 1 }),
  },
  guards: { onError: () => true },
});

type AsynkListCatchReturn = ReturnType<typeof asynkListCatch>;
expectTypeOf<AsynkListCatchReturn>().toEqualTypeOf<Ctx>();
expectTypeOf<Ctx>().toEqualTypeOf<AsynkListCatchReturn>();

const asynkConditionsCatch = createPipe((x: number) => ({ value: x }), {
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
    recover: (ctx: Ctx) => ({ value: ctx.value - 1 }),
    fallback: () => ({ value: 0 }),
  },
  guards: {
    onError: () => true,
    recoverable: (ctx: Ctx) => ctx.value > 0,
    never: () => false,
  },
});

type AsynkConditionsCatchReturn = ReturnType<typeof asynkConditionsCatch>;
expectTypeOf<AsynkConditionsCatchReturn>().toEqualTypeOf<Ctx>();
expectTypeOf<Ctx>().toEqualTypeOf<AsynkConditionsCatchReturn>();
