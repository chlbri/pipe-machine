import recursive from '@bemedev/boolean-recursive';
import { decompose, recompose, type Decompose } from '@bemedev/decompose';

import { GUARD_TYPE } from './constants';
import type { GuardAnd, GuardConfig } from './types/config';

/**
 * A guard implementation: either a boolean literal or a predicate over the
 * context.
 *
 * @template Context - Public context type the guard operates on.
 *
 * @see -- type {@linkcode GuardConfig}
 */
export type GuardImpl<Context> = ((ctx: Context) => boolean) | boolean;

/**
 * Signature of the {@linkcode toPredicate} function.
 *
 * Resolves a {@linkcode GuardConfig} (a name, an `and`/`or` composition, or an
 * array of guards) into a single predicate over the context.
 *
 * @template Context - Context type passed to the produced predicate.
 *
 * @param guardConfig - Guard configuration to compile into a predicate.
 * @param guardsMap - Map of guard names to their {@linkcode GuardImpl}.
 *
 * @returns A predicate function that evaluates the guard against a context.
 */
export type ToPreficate_F = <Context>(
  guardConfig: GuardConfig,
  guardsMap: Record<string, GuardImpl<Context>>,
) => (ctx: Context) => boolean;

/**
 * Compiles a {@linkcode GuardConfig} into a predicate function.
 *
 * Supports three forms:
 * - a guard name resolved from `guardsMap` (boolean literals are wrapped);
 * - an `and` object whose nested guards must all pass;
 * - an `or` object whose nested guards must pass at least one.
 *
 * @param guardConfig - Guard configuration to compile.
 * @param guardsMap - Map of guard names to their {@linkcode GuardImpl}.
 *
 * @returns A predicate function that evaluates the guard against a context.
 *
 * @see -- type {@linkcode ToPreficate_F}, -- type {@linkcode GuardConfig}
 */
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

/**
 * Normalizes a value into an array.
 *
 * Scalars become a single-element array and arrays (mutable or readonly) are
 * copied, so the returned array is always mutable and safe to modify.
 *
 * @template T - Element type of the value.
 *
 * @param v - A single value or an array of values.
 *
 * @returns A new mutable array containing the value(s).
 */
export function toSoA<T>(v: T | T[] | readonly T[]): T[] {
  return Array.isArray(v) ? [...v] : [v as T];
}

/**
 * Signature of the {@linkcode assign} helper.
 *
 * Produces an immutable updater that sets a (possibly nested) key of the context
 * to the result of `action`.
 *
 * @template T - Context object type.
 * @template D - Flattened shape of `T` used to type `key`.
 * @template K - Key to assign, taken from the flattened `D` keys.
 *
 * @param key - Dot/bracket path of the property to update.
 * @param action - Function computing the new value from the current context.
 *
 * @returns A function that returns a new context with `key` replaced.
 */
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

/**
 * Creates an immutable context updater for a given key.
 *
 * When `key` is a simple property the update is a shallow spread. When it is a
 * nested path (dot or bracket notation) the context is decomposed, the leaf
 * replaced, then recomposed with {@linkcode recompose.low} while preserving
 * sibling keys at every level.
 *
 * @param key - Property path to update.
 * @param action - Function computing the new value from the current context.
 *
 * @returns A function that returns a new context with `key` replaced.
 *
 * @see -- type {@linkcode Assign_F}
 */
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
