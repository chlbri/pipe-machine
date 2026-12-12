import type {
  Config,
  ExtractActions,
  ExtractDelays,
  ExtractGuards,
} from './types/config';
import type { GuardImpl } from './utils';

/**
 * Shape of the object passed to `.define(impl)`.
 *
 * Each category (actions, guards, delays) is only required when the pipeline
 * configuration actually uses it — categories with no tokens become `unknown`,
 * so no key is required for them.
 *
 * @template AllGuards - Union of guard names used by the configuration.
 * @template AllActions - Union of action names used by the configuration.
 * @template AllDelays - Union of delay names used by the configuration.
 * @template Context - Public context type the pipeline operates on.
 *
 * @see -- type {@linkcode GuardImpl}
 */
export type MachineDefineInput<
  AllGuards extends string,
  AllActions extends string,
  AllDelays extends string,
  Context,
> = ([AllActions] extends [never]
  ? unknown
  : { actions: Record<AllActions, (ctx: Context) => Context | Promise<Context>> }) &
  ([AllGuards] extends [never]
    ? unknown
    : { guards: Record<AllGuards, GuardImpl<Context>> }) &
  ([AllDelays] extends [never]
    ? unknown
    : { delays: Record<AllDelays, number | ((ctx: Context) => number)> });

/**
 * Descriptions attached to each token of a machine.
 *
 * Keys are token names, values are the list of description lines for that
 * token. Every category is optional so a pipeline can describe only a subset
 * of its tokens.
 *
 * @template AllGuards - Union of guard names used by the configuration.
 * @template AllActions - Union of action names used by the configuration.
 * @template AllDelays - Union of delay names used by the configuration.
 */
export type MachineDescribeInput<
  AllGuards extends string,
  AllActions extends string,
  AllDelays extends string,
> = ([AllActions] extends [never]
  ? unknown
  : { actions?: Partial<Record<AllActions, string[]>> }) &
  ([AllGuards] extends [never]
    ? unknown
    : { guards?: Partial<Record<AllGuards, string[]>> }) &
  ([AllDelays] extends [never]
    ? unknown
    : { delays?: Partial<Record<AllDelays, string[]>> });

/**
 * Whether any function in a record has an asynchronous return type.
 *
 * @template T - Record of functions to inspect.
 */
type HasAsyncIn<T> =
  T extends Record<string, (...args: any[]) => any>
    ? true extends {
        [K in keyof T]: [ReturnType<T[K]>] extends [never]
          ? false
          : ReturnType<T[K]> extends Promise<any>
            ? true
            : false;
      }[keyof T]
      ? true
      : false
    : false;

/**
 * Recursively makes the properties of an object optional while leaving
 * functions and arrays untouched.
 *
 * @template T - Type to make deeply partial.
 */
type DeepPartial<T> = T extends (...args: any[]) => any
  ? T
  : T extends any[] | readonly any[]
    ? T
    : T extends object
      ? {
          [P in keyof T]?: DeepPartial<T[P]>;
        }
      : T;

/**
 * A fully defined, callable pipeline.
 *
 * The optional `IsAsync` flag selects the return types: when `true`, invoking
 * the pipeline and its `build` selector both return a `Promise`.
 *
 * @template Params - Parameter tuple of the pipeline entry function.
 * @template Context - Public context type threaded through the pipeline.
 * @template AllGuards - Union of guard names used by the configuration.
 * @template AllActions - Union of action names used by the configuration.
 * @template AllDelays - Union of delay names used by the configuration.
 * @template IsAsync - Whether the pipeline is asynchronous, defaults to `false`.
 *
 * @see -- type {@linkcode MachineDescribeInput}, -- type {@linkcode MachineDefineInput}
 */
export type MachinePipeline<
  Params extends any[],
  Context,
  AllGuards extends string,
  AllActions extends string,
  AllDelays extends string,
  IsAsync extends boolean = false,
> = {
  (...params: Params): IsAsync extends true ? Promise<Context> : Context;
  build<T1>(
    select: (ctx: Context) => T1,
  ): IsAsync extends true
    ? (...params: Params) => Promise<T1>
    : (...params: Params) => T1;
  describe(
    descriptions: MachineDescribeInput<AllGuards, AllActions, AllDelays>,
  ): MachinePipeline<Params, Context, AllGuards, AllActions, AllDelays, IsAsync>;
  define(
    impl: DeepPartial<MachineDefineInput<AllGuards, AllActions, AllDelays, Context>>,
  ): MachinePipeline<Params, Context, AllGuards, AllActions, AllDelays, IsAsync>;
};

/**
 * The value returned by {@linkcode createPipe}.
 *
 * When the configuration list is empty the type collapses to the bare entry
 * function (plus `build`); otherwise it exposes `describe` and `define`.
 *
 * @template Configs - Tuple of the configuration list.
 * @template AllGuards - Union of guard names used by the configuration.
 * @template AllActions - Union of action names used by the configuration.
 * @template AllDelays - Union of delay names used by the configuration.
 * @template Params - Parameter tuple of the pipeline entry function.
 * @template Context - Public context type produced by the entry function.
 *
 * @see -- type {@linkcode MachinePipeline}, -- type {@linkcode MachineDefineInput}, -- type {@linkcode MachineDescribeInput}
 */
export type MachineTyped<
  Configs extends readonly Config[],
  AllGuards extends string,
  AllActions extends string,
  AllDelays extends string,
  Params extends any[],
  Context,
> = Configs['length'] extends 0
  ? {
      (...params: Params): Context;
      build<T1>(select: (ctx: Context) => T1): (...params: Params) => T1;
    }
  : {
      describe(
        descriptions: MachineDescribeInput<AllGuards, AllActions, AllDelays>,
      ): MachineTyped<Configs, AllGuards, AllActions, AllDelays, Params, Context>;
      define<
        Impl extends MachineDefineInput<AllGuards, AllActions, AllDelays, Context>,
      >(
        impl: Impl,
      ): MachinePipeline<
        Params,
        Context,
        AllGuards,
        AllActions,
        AllDelays,
        [AllDelays] extends [never]
          ? Impl extends { actions: any }
            ? HasAsyncIn<Impl['actions']>
            : false
          : true
      >;
    };

/**
 * Extracts the union of guard names from a tuple of configurations.
 *
 * @template Configs - Tuple of configurations to inspect.
 *
 * @see -- type {@linkcode ExtractGuards}
 */
export type AllGuardsFromConfigs<Configs extends readonly Config[]> =
  Configs extends readonly (infer C extends Config)[] ? ExtractGuards<C> : never;

/**
 * Extracts the union of action names from a tuple of configurations.
 *
 * @template Configs - Tuple of configurations to inspect.
 *
 * @see -- type {@linkcode ExtractActions}
 */
export type AllActionsFromConfigs<Configs extends readonly Config[]> =
  Configs extends readonly (infer C extends Config)[] ? ExtractActions<C> : never;

/**
 * Extracts the union of delay names from a tuple of configurations.
 *
 * @template Configs - Tuple of configurations to inspect.
 *
 * @see -- type {@linkcode ExtractDelays}
 */
export type AllDelaysFromConfigs<Configs extends readonly Config[]> =
  Configs extends readonly (infer C extends Config)[] ? ExtractDelays<C> : never;
