import type { GUARD_TYPE } from '../constants';

type gType = typeof GUARD_TYPE;
type and = gType['and'];
type or = gType['or'];

export type SoA<T> = T | T[] | readonly T[];

export type ReduceArray<T> = T extends SoA<infer U> ? U : T;

export type GuardConfig = string | GuardAnd | GuardOr;

export type GuardAnd = {
  [k in and]: GuardConfig[];
};

export type GuardOr = {
  [k in or]: GuardConfig[];
};

export type Condition = { guard: SoA<GuardConfig>; fn: SoA<Config> };

export type Delayed = { delay: string; fn: SoA<Config> };

/**
 * Declarative asynchronous step. Runs the action named by `name`. On success the
 * optional `then` config is run next. When the action throws, the keys of the
 * `catch` record are guard names and its values are the configs to run for the
 * first matching guard.
 */
export type Asynk = {
  name: string;
  catch: Record<string, SoA<Config>>;
  then?: SoA<Config>;
};

export type Config = readonly Condition[] | string | Delayed | Asynk;

export type ReduceGuards<T extends GuardConfig> = GuardConfig extends T
  ? string
  : T extends string
    ? T
    : T extends GuardAnd
      ? ReduceGuards<T[and][number]>
      : T extends GuardOr
        ? ReduceGuards<T[or][number]>
        : never;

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

type _ExtractGuardsSoA<T> = T extends readonly (infer E)[]
  ? E extends Condition
    ? _ExtractGuards<T>
    : _ExtractGuardsSoA<E>
  : T extends Config
    ? _ExtractGuards<T>
    : never;

type _ExtractGuardsFromThen<T> = T extends { then: infer Then }
  ? _ExtractGuardsSoA<Then>
  : never;

export type ExtractGuards<T extends Config> =
  _ExtractGuards<T> extends infer R extends string ? R : never;

type ExtractActionsFromFn<F> = Config extends F
  ? string
  : F extends string
    ? F
    : F extends Config
      ? _ExtractActions<F>
      : never;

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

type _ExtractActionsSoA<T> = T extends readonly (infer E)[]
  ? E extends Condition
    ? _ExtractActions<T>
    : _ExtractActionsSoA<E>
  : T extends Config
    ? _ExtractActions<T>
    : never;

type _ExtractActionsFromThen<T> = T extends { then: infer Then }
  ? _ExtractActionsSoA<Then>
  : never;

export type ExtractActions<T extends Config> =
  _ExtractActions<T> extends infer R extends string ? R : never;

type ExtractDelayFromFn<F> = Config extends F
  ? never
  : F extends string
    ? never
    : F extends Config
      ? _ExtractDelays<F>
      : never;

type _ExtractDelays<T> = Config extends T
  ? never
  : T extends readonly (infer E extends Condition)[]
    ? ExtractDelayFromFn<ReduceArray<E['fn']>>
    : T extends Delayed
      ? T['delay'] | ExtractDelayFromFn<ReduceArray<T['fn']>>
      : T extends Asynk
        ? _ExtractDelaysSoA<T['catch'][keyof T['catch']]> | _ExtractDelaysFromThen<T>
        : never;

type _ExtractDelaysSoA<T> = T extends readonly (infer E)[]
  ? E extends Condition
    ? _ExtractDelays<T>
    : _ExtractDelaysSoA<E>
  : T extends Config
    ? _ExtractDelays<T>
    : never;

type _ExtractDelaysFromThen<T> = T extends { then: infer Then }
  ? _ExtractDelaysSoA<Then>
  : never;

export type ExtractDelays<T extends Config> =
  _ExtractDelays<T> extends infer R extends string ? R : never;
