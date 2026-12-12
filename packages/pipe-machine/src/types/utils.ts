/**
 * Resolves to `never` when `T` is a promise-like type, otherwise to `T`.
 *
 * Used to reject asynchronous entry functions in {@linkcode createPipe}.
 *
 * @template T - Type to test for promise-likeness.
 */
export type NotPromise<T> = T extends PromiseLike<any> ? never : T;
