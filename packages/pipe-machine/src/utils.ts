import { sleep } from '@bemedev/sleep';

import { toPredicate, toSoA } from './helpers';
import type { Asynk, Condition, Config, Delayed, SoA } from './types/config';

/**
 * A guard implementation: either a boolean literal or a predicate over the
 * context.
 *
 * @template Context - Public context type the guard operates on.
 */
export type GuardImpl<Context> = ((ctx: Context) => boolean) | boolean;

/**
 * Normalizes a single-or-array of configs to a list of configs.
 *
 * Unlike {@linkcode toSoA}, a raw `Condition[]` is kept as a single config
 * instead of being spread into individual (invalid) configs.
 *
 * @param value - A single config or an array of configs.
 *
 * @returns The list of configs.
 *
 * @see -- type {@linkcode SoA}, -- type {@linkcode Config}
 */
function configsOf(value: SoA<Config>): Config[] {
  if (!Array.isArray(value)) return [value as Config];

  const first = value[0];
  const isConditions =
    typeof first === 'object' && first !== null && 'guard' in first && 'fn' in first;

  return isConditions ? [value as unknown as Config] : (value as Config[]);
}

/**
 * A resolved `catch` branch of an {@linkcode Asynk} step: a predicate and the
 * resolved configs to run when it matches.
 */
type CatchBranch = { pred: (ctx: any) => boolean; fns: ResolvedConfig[] };

/**
 * A configuration resolved against concrete implementations, ready to execute.
 *
 * - `action`: a single action function.
 * - `conditions`: ordered branches, the first matching one runs.
 * - `delay`: a delay then nested configs.
 * - `async`: an action with optional `then` and `catch` branches.
 *
 * @see -- type {@linkcode Config}
 */
export type ResolvedConfig =
  | { tag: 'action'; fn: (ctx: any) => any }
  | { tag: 'conditions'; branches: CatchBranch[] }
  | { tag: 'delay'; ms: number | ((ctx: any) => number); fns: ResolvedConfig[] }
  | {
      tag: 'async';
      fn: (ctx: any) => any;
      catches: CatchBranch[];
      then?: ResolvedConfig[];
    };

/**
 * Narrows a configuration to an {@linkcode Asynk} step.
 *
 * @param config - Configuration to test.
 *
 * @returns `true` when `config` is an async step.
 */
function isAsynk(config: Config): config is Asynk {
  return (
    !Array.isArray(config) &&
    typeof config === 'object' &&
    config !== null &&
    'name' in config &&
    'catch' in config
  );
}

/**
 * Resolves a list of configurations against the provided implementations.
 *
 * @param configs - Configurations to resolve.
 * @param impl - Implementations of actions, guards and delays.
 *
 * @returns The resolved configurations.
 *
 * @see -- type {@linkcode ResolvedConfig}
 */
export const resolveMany = (
  configs: readonly Config[],
  impl: any,
): ResolvedConfig[] => {
  return configs.map(c => resolveOne(c, impl));
};

/**
 * Resolves a single configuration against the provided implementations.
 *
 * @param config - Configuration to resolve.
 * @param impl - Implementations of actions, guards and delays.
 *
 * @returns The resolved configuration.
 *
 * @see -- type {@linkcode ResolvedConfig}
 */
const resolveOne = (config: Config, impl: any): ResolvedConfig => {
  if (isAsynk(config)) {
    const catches = Object.entries(config.catch).map(([guard, cfg]) => ({
      pred: toPredicate(guard, impl.guards),
      fns: resolveMany(configsOf(cfg), impl),
    }));
    const then = config.then;

    return {
      tag: 'async',
      fn: impl.actions[config.name],
      catches,
      then: then === undefined ? undefined : resolveMany(configsOf(then), impl),
    };
  }

  if (Array.isArray(config)) {
    return {
      tag: 'conditions',
      branches: (config as readonly Condition[]).map(condition => {
        const guards = toSoA(condition.guard);
        const preds = guards.map(g => toPredicate(g, impl.guards));
        const pred =
          preds.length === 1 ? preds[0] : (ctx: any) => preds.every(p => p(ctx));
        return { pred, fns: resolveMany(toSoA(condition.fn), impl) };
      }),
    };
  }

  if (typeof config === 'string') {
    return { tag: 'action', fn: impl.actions[config] };
  }

  const delayed = config as Delayed;
  return {
    tag: 'delay',
    ms: impl.delays[delayed.delay],
    fns: resolveMany(toSoA(delayed.fn), impl),
  };
};

/**
 * Runs the first matching `catch` branch for an error.
 *
 * @template R - Result type produced by `exec`.
 *
 * @param catches - Catch branches in declaration order.
 * @param ctx - Context passed to the branch predicates.
 * @param error - Error to rethrow when no branch matches.
 * @param exec - Executor used to run the matched branch configurations.
 *
 * @returns The context produced by the matched branch.
 *
 * @throws The original `error` when no branch matches.
 */
const runCatch = <R>(
  catches: CatchBranch[],
  ctx: any,
  error: unknown,
  exec: (config: ResolvedConfig, ctx: any) => R,
): R => {
  for (const { pred, fns } of catches) {
    if (pred(ctx)) {
      let result = ctx;
      for (const fn of fns) result = exec(fn, result);
      return result;
    }
  }
  throw error;
};

/**
 * Executes a resolved configuration synchronously.
 *
 * @param resolved - Resolved configuration to run.
 * @param ctx - Current context.
 *
 * @returns The resulting context.
 *
 * @see -- type {@linkcode ResolvedConfig}
 */
export const executeResolved = (resolved: ResolvedConfig, ctx: any): any => {
  switch (resolved.tag) {
    case 'action':
      return resolved.fn(ctx);

    case 'conditions': {
      for (const { pred, fns } of resolved.branches) {
        if (pred(ctx)) {
          let result = ctx;
          for (const fn of fns) result = executeResolved(fn, result);
          return result;
        }
      }
      return ctx;
    }

    // case 'delay': {
    //   let result = ctx;
    //   for (const fn of resolved.fns) result = executeResolved(fn, result);
    //   return result;
    // }

    case 'async': {
      try {
        let result = resolved.fn(ctx);
        if (resolved.then)
          for (const fn of resolved.then) result = executeResolved(fn, result);
        return result;
      } catch (error) {
        return runCatch(resolved.catches, ctx, error, executeResolved);
      }
    }
  }
};

/**
 * Executes a resolved configuration asynchronously, awaiting actions and
 * sleeping for delays.
 *
 * @param resolved - Resolved configuration to run.
 * @param ctx - Current context.
 *
 * @returns A promise of the resulting context.
 *
 * @see -- type {@linkcode ResolvedConfig}
 */
export const executeResolvedAsync = async (
  resolved: ResolvedConfig,
  ctx: any,
): Promise<any> => {
  switch (resolved.tag) {
    case 'action':
      return await resolved.fn(ctx);

    case 'conditions': {
      for (const { pred, fns } of resolved.branches) {
        if (pred(ctx)) {
          let result = ctx;
          for (const fn of fns) result = await executeResolvedAsync(fn, result);
          return result;
        }
      }
      return ctx;
    }

    case 'delay': {
      const ms = typeof resolved.ms === 'function' ? resolved.ms(ctx) : resolved.ms;
      await sleep(ms);
      let result = ctx;
      for (const fn of resolved.fns) result = await executeResolvedAsync(fn, result);
      return result;
    }

    case 'async': {
      try {
        let result = await resolved.fn(ctx);
        if (resolved.then)
          for (const fn of resolved.then)
            result = await executeResolvedAsync(fn, result);
        return result;
      } catch (error) {
        for (const { pred, fns } of resolved.catches) {
          if (pred(ctx)) {
            let result = ctx;
            for (const fn of fns) result = await executeResolvedAsync(fn, result);
            return result;
          }
        }
        throw error;
      }
    }
  }
};

/**
 * Detects whether a value is an `async` function.
 *
 * @param fn - Value to test.
 *
 * @returns `true` when `fn` is an async function.
 */
export const isAsyncFunction = (
  fn: unknown,
): fn is (...args: any[]) => Promise<any> =>
  (fn as any)?.constructor?.name === 'AsyncFunction';

/**
 * Whether any function in a record is an async function.
 *
 * @param fns - Record of functions to inspect.
 *
 * @returns `true` when at least one value is async.
 *
 * @see {@linkcode isAsyncFunction}
 */
export const hasAsyncFns = (fns: Record<string, unknown>): boolean => {
  return Object.values(fns).some(isAsyncFunction);
};

/**
 * Whether a resolved configuration contains a delay at any depth.
 *
 * @param config - Resolved configuration to inspect.
 *
 * @returns `true` when a delay is found.
 *
 * @see -- type {@linkcode ResolvedConfig}
 */
const hasDelayIn = (config: ResolvedConfig): boolean => {
  switch (config.tag) {
    case 'action':
      return false;

    case 'delay':
      return true;

    case 'conditions':
      return config.branches.some(branch => branch.fns.some(hasDelayIn));

    case 'async':
      return (
        (config.then?.some(hasDelayIn) ?? false) ||
        config.catches.some(branch => branch.fns.some(hasDelayIn))
      );
  }
};

/**
 * Whether a resolved pipeline contains a delay at any depth.
 *
 * Nested delays (inside `then`/`catch` of an {@linkcode Asynk} or inside a
 * condition branch) must make the pipeline asynchronous too.
 *
 * @param configs - Resolved configurations to inspect.
 *
 * @returns `true` when at least one delay is found.
 *
 * @see -- type {@linkcode ResolvedConfig}
 */
export const hasDelay = (configs: readonly ResolvedConfig[]): boolean =>
  configs.some(hasDelayIn);
