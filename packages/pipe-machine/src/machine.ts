import type {
  AllActionsFromConfigs,
  AllDelaysFromConfigs,
  AllGuardsFromConfigs,
  MachineTyped,
} from './machine.types';
import type { Config } from './types/config';
import { NotPromise } from './types/utils';
import {
  executeResolved,
  executeResolvedAsync,
  hasAsyncFns,
  hasDelay,
  resolveMany,
} from './utils';

/**
 * Keys of the description categories merged by `.describe()`.
 */
const DESCRIPTION_KEYS = ['actions', 'guards', 'delays'] as const;

/**
 * Merges a partial description object into a target description object.
 *
 * Only the categories listed in {@linkcode DESCRIPTION_KEYS} are merged, and
 * each category is merged shallowly so new token descriptions are added while
 * existing ones are preserved.
 *
 * @param target - Description object to mutate and return.
 * @param descriptions - Partial descriptions to merge into `target`.
 *
 * @returns The mutated `target`.
 */
const mergeDescriptions = (
  target: Record<string, any>,
  descriptions: any,
): Record<string, any> => {
  for (const key of DESCRIPTION_KEYS) {
    const value = descriptions?.[key];
    if (value) target[key] = { ...(target[key] ?? {}), ...value };
  }
  return target;
};

/**
 * Internal implementation backing {@linkcode createPipe} when at least one
 * configuration is provided.
 *
 * It stores the entry function and configurations until `.define()` is called,
 * at which point it resolves the configurations and returns a callable pipeline
 * (sync or async).
 */
class MachineTypedImpl {
  /** Entry function producing the initial context from the pipeline params. */
  private readonly __firstFn: (...args: any[]) => any;

  /** Ordered configurations declared at creation time. */
  private readonly __configs: readonly Config[];

  /** Descriptions accumulated through `.describe()`. */
  private __descriptions: Record<string, any>;

  /** Implementations provided through `.define()`. */
  private __impl: any = {};

  /**
   * Creates a machine implementation.
   *
   * @param firstFn - Entry function producing the initial context.
   * @param configs - Ordered configurations of the pipeline.
   * @param descriptions - Initial descriptions, defaults to `{}`.
   */
  constructor(
    firstFn: (...args: any[]) => any,
    configs: readonly Config[],
    descriptions: Record<string, any> = {},
  ) {
    this.__firstFn = firstFn;
    this.__configs = configs;
    this.__descriptions = descriptions;
  }

  /**
   * Merges additional descriptions into this machine.
   *
   * @param descriptions - Partial descriptions keyed by category and token name.
   *
   * @returns The same instance, allowing chaining.
   */
  describe = (descriptions: any) => {
    mergeDescriptions(this.__descriptions, descriptions);
    return this;
  };

  /**
   * Resolves the configurations against the provided implementations and
   * returns a callable pipeline.
   *
   * When a delay or an async action is present the returned function is async;
   * otherwise it is synchronous. The returned function also exposes `build`,
   * `describe` and `define`.
   *
   * @param impl - Map of action, guard and delay implementations.
   *
   * @returns A callable pipeline (sync or async).
   *
   * @see -- type {@linkcode MachinePipeline}, -- type {@linkcode MachineDefineInput}
   */
  define = (impl: any) => {
    this.__impl = impl;
    const resolved = resolveMany(this.__configs, this.__impl);
    const isAsync =
      hasDelay(resolved) ||
      (this.__impl.actions && hasAsyncFns(this.__impl.actions));

    if (isAsync) {
      const asyncFn = async (...params: any[]) => {
        let ctx: any = this.__firstFn(...params);
        for (const r of resolved) ctx = await executeResolvedAsync(r, ctx);
        return ctx;
      };
      (asyncFn as any).build =
        (select: any) =>
        async (...params: any[]) =>
          select(await asyncFn(...params));

      (asyncFn as any).descriptions = { ...this.__descriptions };
      (asyncFn as any).describe = (descriptions: any) => {
        mergeDescriptions((asyncFn as any).descriptions, descriptions);
        return asyncFn;
      };

      (asyncFn as any).define = (impl2: any) => {
        return new MachineTypedImpl(
          this.__firstFn,
          this.__configs,
          this.__descriptions,
        ).define({
          actions: { ...this.__impl.actions, ...impl2.actions },
          guards: { ...this.__impl.guards, ...impl2.guards },
          delays: { ...this.__impl.delays, ...impl2.delays },
        });
      };
      return asyncFn;
    }

    const syncFn = (...params: any[]) => {
      let ctx: any = this.__firstFn(...params);
      for (const r of resolved) ctx = executeResolved(r, ctx);
      return ctx;
    };
    (syncFn as any).build =
      (select: any) =>
      (...params: any[]) =>
        select(syncFn(...params));

    (syncFn as any).descriptions = { ...this.__descriptions };
    (syncFn as any).describe = (descriptions: any) => {
      mergeDescriptions((syncFn as any).descriptions, descriptions);
      return syncFn;
    };

    (syncFn as any).define = (impl2: any) => {
      return new MachineTypedImpl(
        this.__firstFn,
        this.__configs,
        this.__descriptions,
      ).define({
        actions: { ...this.__impl.actions, ...impl2.actions },
        guards: { ...(this.__impl.guards || {}), ...(impl2.guards || {}) },
        delays: { ...(this.__impl.delays || {}), ...(impl2.delays || {}) },
      });
    };
    return syncFn;
  };
}

/**
 * Creates a strongly-typed pipeline builder.
 *
 * The `firstFn` establishes the input parameters and the initial context. Each
 * configuration in `configs` is applied in order against the context returned
 * by the previous step. No configuration yields a bare callable entry function.
 *
 * @template Params - Parameter tuple accepted by `firstFn`.
 * @template R - Context type produced by `firstFn`.
 * @template Configs - Tuple type of the provided configurations.
 *
 * @param firstFn - Entry function defining the input parameters and initial
 *   context (must not return a `Promise`, see {@linkcode NotPromise}).
 * @param configs - Ordered configurations: plain action names, condition
 *   branches, delayed actions or async steps.
 *
 * @returns A {@linkcode MachineTyped} builder exposing `.describe()` and
 *   `.define()`.
 *
 * @see -- type {@linkcode MachineTyped}
 */
export function createPipe<
  Params extends any[],
  R,
  const Configs extends readonly Config[],
>(
  firstFn: (...params: Params) => NotPromise<R>,
  ...configs: Configs
): MachineTyped<
  Configs,
  AllGuardsFromConfigs<Configs>,
  AllActionsFromConfigs<Configs>,
  AllDelaysFromConfigs<Configs>,
  Params,
  R
> {
  if (configs.length === 0) {
    const out: any = firstFn;
    out.build =
      (select: any) =>
      (...params: Params) =>
        select(out(...params));

    return out;
  }
  return new MachineTypedImpl(firstFn, configs) as any;
}
