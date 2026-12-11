export type NotPromise<T> = T extends PromiseLike<any> ? never : T;
