import { sleep } from '@bemedev/sleep';

import { toPredicate, toSoA } from './helpers';
import type { Asynk, Condition, Config, Delayed, SoA } from './types/config';

export type GuardImpl<Context> = ((ctx: Context) => boolean) | boolean;

/**
 * Normalizes a single-or-array of configs to a list of configs.
 *
 * Unlike {@linkcode toSoA}, a raw `Condition[]` is kept as a single config
 * instead of being spread into individual (invalid) configs.
 */
function configsOf(value: SoA<Config>): Config[] {
  if (!Array.isArray(value)) return [value as Config];

  const first = value[0];
  const isConditions =
    typeof first === 'object' && first !== null && 'guard' in first && 'fn' in first;

  return isConditions ? [value as unknown as Config] : (value as Config[]);
}

type CatchBranch = { pred: (ctx: any) => boolean; fns: ResolvedConfig[] };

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

function isAsynk(config: Config): config is Asynk {
  return (
    !Array.isArray(config) &&
    typeof config === 'object' &&
    config !== null &&
    'name' in config &&
    'catch' in config
  );
}

export const resolveMany = (
  configs: readonly Config[],
  impl: any,
): ResolvedConfig[] => {
  return configs.map(c => resolveOne(c, impl));
};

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

    case 'delay': {
      let result = ctx;
      for (const fn of resolved.fns) result = executeResolved(fn, result);
      return result;
    }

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

export const isAsyncFunction = (
  fn: unknown,
): fn is (...args: any[]) => Promise<any> =>
  (fn as any)?.constructor?.name === 'AsyncFunction';

export const hasAsyncFns = (fns: Record<string, unknown>): boolean => {
  return Object.values(fns).some(isAsyncFunction);
};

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
 */
export const hasDelay = (configs: readonly ResolvedConfig[]): boolean =>
  configs.some(hasDelayIn);
