/*!
 * Copyright 2024 Mirata Software LLC
 */

/**
 * Type used to defer the settlement of a Promise to a later point in time.
 * This is needed when the logic required to fulfill the promise is asynchronous
 * in nature but does not return a Promise, and thus, cannot be specified in the
 * executor function of the Promise. However, the functions used to settle the
 * Promise are only made available to the Promise executor function (as an input
 * parameters). The deferred Promise solution involves first storing a reference
 * to the Promise's settlement functions during the execution of the executor
 * function.  Then once the Promise has been fully instantiated, storing a
 * reference to the Promise object itself.
 */
export interface DeferredPromise<T> {
  promise: Promise<T> | undefined
  resolve: (value: T) => void
  reject: (value: T) => void
}
