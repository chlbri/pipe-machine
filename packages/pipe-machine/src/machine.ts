import {
  executeResolved,
  executeResolvedAsync,
  hasAsyncFns,
  resolveMany,
} from './helpers';
import type {
  AllActionsFromConfigs,
  AllDelaysFromConfigs,
  AllGuardsFromConfigs,
  MachineTyped,
} from './machine.types';
import type { Config, Delayed } from './types/config';
import { NotPromise } from './types/utils';

function configHasDelay(c: Config): c is Delayed {
  return !Array.isArray(c) && typeof c === 'object' && 'delay' in c;
}

const DESCRIPTION_KEYS = ['actions', 'guards', 'delays'] as const;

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

class MachineTypedImpl {
  readonly #firstFn: (...args: any[]) => any;
  readonly #configs: readonly Config[];
  readonly #hasDelays: boolean;
  #descriptions: Record<string, any>;
  #impl: any = {};

  constructor(
    firstFn: (...args: any[]) => any,
    configs: readonly Config[],
    descriptions: Record<string, any> = {},
  ) {
    this.#firstFn = firstFn;
    this.#configs = configs;
    this.#hasDelays = configs.some(configHasDelay);
    this.#descriptions = descriptions;
  }

  describe = (descriptions: any) => {
    mergeDescriptions(this.#descriptions, descriptions);
    return this;
  };

  define = (impl: any) => {
    this.#impl = impl;
    const resolved = resolveMany(this.#configs, this.#impl);
    const isAsync =
      this.#hasDelays || (this.#impl.actions && hasAsyncFns(this.#impl.actions));

    if (isAsync) {
      const asyncFn = async (...params: any[]) => {
        let ctx: any = this.#firstFn(...params);
        for (const r of resolved) ctx = await executeResolvedAsync(r, ctx);
        return ctx;
      };
      (asyncFn as any).build =
        (select: any) =>
        async (...params: any[]) =>
          select(await asyncFn(...params));

      (asyncFn as any).descriptions = { ...this.#descriptions };
      (asyncFn as any).describe = (descriptions: any) => {
        mergeDescriptions((asyncFn as any).descriptions, descriptions);
        return asyncFn;
      };

      (asyncFn as any).define = (impl2: any) => {
        return new MachineTypedImpl(
          this.#firstFn,
          this.#configs,
          this.#descriptions,
        ).define({
          actions: { ...this.#impl.actions, ...impl2.actions },
          guards: { ...this.#impl.guards, ...impl2.guards },
          delays: { ...this.#impl.delays, ...impl2.delays },
        });
      };
      return asyncFn;
    }

    const syncFn = (...params: any[]) => {
      let ctx: any = this.#firstFn(...params);
      for (const r of resolved) ctx = executeResolved(r, ctx);
      return ctx;
    };
    (syncFn as any).build =
      (select: any) =>
      (...params: any[]) =>
        select(syncFn(...params));

    (syncFn as any).descriptions = { ...this.#descriptions };
    (syncFn as any).describe = (descriptions: any) => {
      mergeDescriptions((syncFn as any).descriptions, descriptions);
      return syncFn;
    };

    (syncFn as any).define = (impl2: any) => {
      return new MachineTypedImpl(
        this.#firstFn,
        this.#configs,
        this.#descriptions,
      ).define({
        actions: { ...this.#impl.actions, ...impl2.actions },
        guards: { ...(this.#impl.guards || {}), ...(impl2.guards || {}) },
        delays: { ...(this.#impl.delays || {}), ...(impl2.delays || {}) },
      });
    };
    return syncFn;
  };
}

export function createPipe<
  Params extends any[],
  const R,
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
