import type { Equals } from '@bemedev/pipe';

/**
 * Get the previous member of an array given the current index.
 * Returns never if index is 0 or out of bounds.
 *
 * @template T - Source tuple.
 * @template I - Index whose predecessor is wanted.
 * @template _Acc - Internal accumulator used during recursion.
 *
 * @example
 * ```ts
 * type Arr = [string, number, boolean];
 * type Prev = Previous<Arr, 2>; // number
 * type NoPrev = Previous<Arr, 0>; // never
 * ```
 */
export type Previous<
  T extends readonly unknown[],
  I extends number,
  _Acc extends unknown[] = [],
> = I extends 0
  ? never
  : _Acc['length'] extends I
    ? T extends readonly []
      ? never
      : _Acc extends readonly [...infer _Rest, infer Last]
        ? Last
        : never
    : T extends readonly [infer H, ...infer Rest]
      ? Previous<Rest, I, [..._Acc, H]>
      : never;

/**
 * Get the first index of an element inside an array.
 * Returns the index of the first element that extends `E`, or never if not
 * found.
 *
 * @template T - Tuple to search.
 * @template E - Element type to look for.
 * @template _Acc - Internal accumulator used during recursion.
 *
 * @example
 * ```ts
 * type Arr = [string, number, boolean];
 * type Index = FirstIndexOf<Arr, number>; // 1
 * type NotFound = FirstIndexOf<Arr, symbol>; // never
 * ```
 */
export type FirstIndexOf<
  T extends readonly unknown[],
  E,
  _Acc extends unknown[] = [],
> = T extends readonly [infer First, ...infer Rest]
  ? First extends E
    ? _Acc['length']
    : FirstIndexOf<Rest, E, [..._Acc, First]>
  : never;

/**
 * Get all indices of an element inside an array.
 * Returns every index where the element extends `E`, or never if not found.
 *
 * @template T - Tuple to search.
 * @template E - Element type to look for.
 * @template _Acc - Internal accumulator used during recursion.
 *
 * @example
 * ```ts
 * type Arr = [string, number, boolean];
 * type Index = IndexOf<Arr, number>; // 1
 * type AllStrings = IndexOf<['a', 'b', 'c'], string>; // 0 | 1 | 2
 * type NotFound = IndexOf<Arr, symbol>; // never
 * ```
 */
export type IndexOf<
  T extends readonly unknown[],
  E,
  _Acc extends unknown[] = [],
> = T extends readonly [infer First, ...infer Rest]
  ? (First extends E ? _Acc['length'] : never) | IndexOf<Rest, E, [..._Acc, First]>
  : never;

/**
 * Removes duplicate entries from a tuple of strings while preserving order.
 *
 * @template T - Tuple of strings to deduplicate.
 * @template Seen - Internal accumulator of already-seen keys.
 * @template Acc - Internal accumulator of the deduplicated result.
 */
export type UniqueOrdered<
  T extends readonly string[],
  Seen extends string = never,
  Acc extends readonly string[] = [],
> = T extends readonly [infer H extends string, ...infer Rest extends string[]]
  ? H extends Seen
    ? UniqueOrdered<Rest, Seen, Acc>
    : UniqueOrdered<Rest, Seen | H, [...Acc, H]>
  : Acc;

/**
 * Whether the first key of a tuple of strings appears more than once.
 *
 * @template T - Tuple of strings to inspect.
 *
 * @see -- type {@linkcode IndexOf}
 */
export type FirstKeyIsDuplicated<T extends readonly string[]> = [
  Exclude<IndexOf<T, T[0]>, 0>,
] extends [never]
  ? false
  : true;

/**
 * Builds a tuple type of length `N`.
 *
 * @template N - Target length.
 * @template T - Internal accumulator, defaults to the empty tuple.
 */
type BuildTuple<N extends number, T extends unknown[] = []> = T['length'] extends N
  ? T
  : BuildTuple<N, [...T, unknown]>;

/**
 * Subtracts `B` from `A` at the type level.
 *
 * @template A - Minuend.
 * @template B - Subtrahend.
 *
 * @see -- type {@linkcode BuildTuple}
 */
type Minus<A extends number, B extends number> =
  BuildTuple<A> extends [...BuildTuple<B>, ...infer R] ? R['length'] : never;

/**
 * Removes the element at index `I` from a tuple.
 *
 * @template T - Tuple to modify.
 * @template I - Index to remove.
 *
 * @see -- type {@linkcode Minus}
 */
export type RemoveIndexOf<
  T extends readonly unknown[],
  I extends number,
> = T extends readonly [infer H, ...infer Rest]
  ? I extends 0
    ? Rest
    : [H, ...RemoveIndexOf<Rest, Minus<I, 1>>]
  : [];

/**
 * Recursively checks whether key `K` is duplicated in tuple `T`.
 *
 * @template T - Tuple of strings to inspect.
 * @template K - Key to check.
 *
 * @see -- type {@linkcode IndexOf}, -- type {@linkcode Previous}, -- type {@linkcode RemoveIndexOf}
 */
type _IsDuplicatedKey<T extends readonly string[], K extends T[number]> =
  IndexOf<T, K> extends infer Idx extends number
    ? Previous<T, Idx> extends infer PK extends string
      ? PK extends K
        ? true
        : _IsDuplicatedKey<RemoveIndexOf<T, Idx>, K>
      : false
    : false;

/**
 * Whether key `K` is duplicated inside tuple `T`.
 *
 * @template T - Tuple of strings to inspect.
 * @template K - Key to check.
 *
 * @see -- type {@linkcode Equals}
 */
export type IsDuplicatedKey<
  T extends readonly string[],
  K extends T[number],
  D extends _IsDuplicatedKey<T, K> = _IsDuplicatedKey<T, K>,
> = Equals<D, never> extends true ? false : D;
