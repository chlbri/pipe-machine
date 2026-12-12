import recursive from '@bemedev/boolean-recursive';
import { decompose, recompose, type Decompose } from '@bemedev/decompose';

import { GUARD_TYPE } from './constants';
import type { GuardAnd, GuardConfig } from './types/config';

export type GuardImpl<Context> = ((ctx: Context) => boolean) | boolean;

export type ToPreficate_F = <Context>(
  guardConfig: GuardConfig,
  guardsMap: Record<string, GuardImpl<Context>>,
) => (ctx: Context) => boolean;

export const toPredicate: ToPreficate_F = (guardConfig, guardsMap) => {
  if (typeof guardConfig === 'string') {
    const impl = guardsMap[guardConfig];
    return typeof impl === 'boolean' ? () => impl : impl;
  }

  if (GUARD_TYPE.and in guardConfig) {
    const preds = (guardConfig as GuardAnd)[GUARD_TYPE.and].map((g: GuardConfig) =>
      toPredicate(g, guardsMap),
    );
    return recursive(...preds);
  }

  const preds = guardConfig[GUARD_TYPE.or].map(g => toPredicate(g, guardsMap));
  return ctx => preds.some(check => check(ctx));
};

export function toSoA<T>(v: T | T[] | readonly T[]): T[] {
  return Array.isArray(v) ? [...v] : [v as T];
}

export type Assign_F = <
  T extends object,
  D extends Decompose<T, { object: 'both'; sep: '.'; start: false }> = Decompose<
    T,
    { object: 'both'; sep: '.'; start: false }
  >,
  K extends keyof D & string = keyof D & string,
>(
  key: K,
  action: (arg: T) => any,
) => (ctx: T) => T;

export const assign: Assign_F = (key, action) => {
  return ctx => {
    const value = action(ctx);
    if (!key.includes('.') && !key.includes('[')) {
      return { ...ctx, [key]: value } as any;
    }
    const flat: Record<string, unknown> = decompose(ctx, {
      object: 'both',
      start: false,
      sep: '.',
    }) as any;
    (flat as any)[key] = value;
    return recompose.low(flat);
  };
};
