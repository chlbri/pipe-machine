import type { GUARD_TYPE } from '../constants';

/** Shape of the {@linkcode GUARD_TYPE} constant. */
type gType = typeof GUARD_TYPE;

/** The `and` discriminator value of {@linkcode GUARD_TYPE}. */
type and = gType['and'];

/** The `or` discriminator value of {@linkcode GUARD_TYPE}. */
type or = gType['or'];

/**
 * "Single or Array": a single value, a mutable array of values, or a readonly
 * array of values.
 *
 * @template T - Element type.
 */
export type SoA<T> = T | T[] | readonly T[];

/**
 * Extracts the element type of a {@linkcode SoA} value, leaving non-array types
 * unchanged.
 *
 * @template T - Value type to reduce.
 */
export type ReduceArray<T> = T extends SoA<infer U> ? U : T;

/**
 * A guard configuration: a guard name, an `and` composition, or an `or`
 * composition.
 *
 * @see -- type {@linkcode GuardAnd}, -- type {@linkcode GuardOr}
 */
export type GuardConfig = string | GuardAnd | GuardOr;

/**
 * Conjunction of guard configurations: every nested guard must pass.
 *
 * @see -- type {@linkcode GuardConfig}
 */
export type GuardAnd = {
  [k in and]: GuardConfig[];
};

/**
 * Disjunction of guard configurations: at least one nested guard must pass.
 *
 * @see -- type {@linkcode GuardConfig}
 */
export type GuardOr = {
  [k in or]: GuardConfig[];
};

/**
 * A conditional branch: when `guard` passes, `fn` is executed.
 *
 * @see -- type {@linkcode GuardConfig}, -- type {@linkcode Config}
 */
export type Condition = { guard: SoA<GuardConfig>; fn: SoA<Config> };

/**
 * A delayed step: waits for the named `delay`, then runs `fn`.
 *
 * @see -- type {@linkcode Config}
 */
export type Delayed = { delay: string; fn: SoA<Config> };

/**
 * Declarative asynchronous step. Runs the action named by `name`. On success the
 * optional `then` config is run next. When the action throws, the keys of the
 * `catch` record are guard names and its values are the configs to run for the
 * first matching guard.
 *
 * @see -- type {@linkcode Config}
 */
export type Asynk = {
  name: string;
  catch: Record<string, SoA<Config>>;
  then?: SoA<Config>;
};

/**
 * Any element of a pipeline configuration list: a conditional-branch list, an
 * action name, a delayed step, or an async step.
 *
 * @see -- type {@linkcode Condition}, -- type {@linkcode Delayed}, -- type {@linkcode Asynk}
 */
export type Config = readonly Condition[] | string | Delayed | Asynk;

/**
 * Flattens a {@linkcode GuardConfig} into the union of guard names it
 * references.
 *
 * @template T - Guard configuration to reduce.
 *
 * @see -- type {@linkcode GuardConfig}
 */
export type ReduceGuards<T extends GuardConfig> = GuardConfig extends T
  ? string
  : T extends string
    ? T
    : T extends GuardAnd
      ? ReduceGuards<T[and][number]>
      : T extends GuardOr
        ? ReduceGuards<T[or][number]>
        : never;

/**
 * Recursively extracts guard names from a {@linkcode Config}.
 *
 * @template T - Configuration to inspect.
 */
type _ExtractGuards<T> = Config extends T
  ? string
  : T extends readonly (infer E extends Condition)[]
    ? ReduceArray<E['guard']> extends infer R1 extends GuardConfig
      ? ReduceGuards<R1> extends infer R extends string
        ? R | _ExtractGuards<ReduceArray<E['fn']>>
        : never
      : never
    : T extends Delayed
      ? _ExtractGuards<ReduceArray<T['fn']>>
      : T extends Asynk
        ? | Extract<keyof T['catch'], string>
          | _ExtractGuardsSoA<T['catch'][keyof T['catch']]>
          | _ExtractGuardsFromThen<T>
        : never;

/**
 * Extracts guard names from a {@linkcode SoA} of configurations.
 *
 * @template T - Value to inspect.
 */
type _ExtractGuardsSoA<T> = T extends readonly (infer E)[]
  ? E extends Condition
    ? _ExtractGuards<T>
    : _ExtractGuardsSoA<E>
  : T extends Config
    ? _ExtractGuards<T>
    : never;

/**
 * Extracts guard names from the optional `then` of an {@linkcode Asynk}.
 *
 * @template T - Async step type.
 */
type _ExtractGuardsFromThen<T> = T extends { then: infer Then }
  ? _ExtractGuardsSoA<Then>
  : never;

/**
 * Extracts the union of guard names referenced by a {@linkcode Config}.
 *
 * @template T - Configuration to inspect.
 *
 * @see -- type {@linkcode ReduceGuards}
 */
export type ExtractGuards<T extends Config> =
  _ExtractGuards<T> extends infer R extends string ? R : never;

/**
 * Extracts action names from an action-bearing configuration or value.
 *
 * @template F - Value to inspect.
 */
type ExtractActionsFromFn<F> = Config extends F
  ? string
  : F extends string
    ? F
    : F extends Config
      ? _ExtractActions<F>
      : never;

/**
 * Recursively extracts action names from a {@linkcode Config}.
 *
 * @template T - Configuration to inspect.
 */
type _ExtractActions<T> = Config extends T
  ? string
  : T extends readonly (infer E extends Condition)[]
    ? E extends Condition
      ? ExtractActionsFromFn<ReduceArray<E['fn']>>
      : never
    : T extends Delayed
      ? ExtractActionsFromFn<ReduceArray<T['fn']>>
      : T extends string
        ? T
        : T extends Asynk
          ? | T['name']
            | _ExtractActionsSoA<T['catch'][keyof T['catch']]>
            | _ExtractActionsFromThen<T>
          : never;

/**
 * Extracts action names from a {@linkcode SoA} of configurations.
 *
 * @template T - Value to inspect.
 */
type _ExtractActionsSoA<T> = T extends readonly (infer E)[]
  ? E extends Condition
    ? _ExtractActions<T>
    : _ExtractActionsSoA<E>
  : T extends Config
    ? _ExtractActions<T>
    : never;

/**
 * Extracts action names from the optional `then` of an {@linkcode Asynk}.
 *
 * @template T - Async step type.
 */
type _ExtractActionsFromThen<T> = T extends { then: infer Then }
  ? _ExtractActionsSoA<Then>
  : never;

/**
 * Extracts the union of action names referenced by a {@linkcode Config}.
 *
 * @template T - Configuration to inspect.
 */
export type ExtractActions<T extends Config> =
  _ExtractActions<T> extends infer R extends string ? R : never;

/**
 * Extracts delay names from a delay-bearing configuration.
 *
 * @template F - Value to inspect.
 */
type ExtractDelayFromFn<F> = Config extends F
  ? never
  : F extends string
    ? never
    : F extends Config
      ? _ExtractDelays<F>
      : never;

/**
 * Recursively extracts delay names from a {@linkcode Config}.
 *
 * @template T - Configuration to inspect.
 */
type _ExtractDelays<T> = Config extends T
  ? never
  : T extends readonly (infer E extends Condition)[]
    ? ExtractDelayFromFn<ReduceArray<E['fn']>>
    : T extends Delayed
      ? T['delay'] | ExtractDelayFromFn<ReduceArray<T['fn']>>
      : T extends Asynk
        ? _ExtractDelaysSoA<T['catch'][keyof T['catch']]> | _ExtractDelaysFromThen<T>
        : never;

/**
 * Extracts delay names from a {@linkcode SoA} of configurations.
 *
 * @template T - Value to inspect.
 */
type _ExtractDelaysSoA<T> = T extends readonly (infer E)[]
  ? E extends Condition
    ? _ExtractDelays<T>
    : _ExtractDelaysSoA<E>
  : T extends Config
    ? _ExtractDelays<T>
    : never;

/**
 * Extracts delay names from the optional `then` of an {@linkcode Asynk}.
 *
 * @template T - Async step type.
 */
type _ExtractDelaysFromThen<T> = T extends { then: infer Then }
  ? _ExtractDelaysSoA<Then>
  : never;

/**
 * Extracts the union of delay names referenced by a {@linkcode Config}.
 *
 * @template T - Configuration to inspect.
 */
export type ExtractDelays<T extends Config> =
  _ExtractDelays<T> extends infer R extends string ? R : never;
