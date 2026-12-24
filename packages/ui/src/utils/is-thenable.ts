/** Did the app's callback return a promise (or anything with a `then`)? */
export const isThenable = (v: unknown): v is PromiseLike<unknown> =>
  typeof (v as PromiseLike<unknown> | undefined)?.then === 'function'
