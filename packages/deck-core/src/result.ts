/** Represents a successful computation holding a value of type `T`. */
export interface Ok<T> {
  readonly ok: true;
  readonly value: T;
}

/** Represents a failed computation holding an error of type `E`. */
export interface Err<E> {
  readonly ok: false;
  readonly error: E;
}

/** Discriminated union for expected domain outcomes without throwing. */
export type Result<T, E> = Ok<T> | Err<E>;

/** Creates an `Ok` result. */
export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

/** Creates an `Err` result. */
export function err<E>(error: E): Err<E> {
  return { ok: false, error };
}

/** Type guard for `Ok`. */
export function isOk<T, E>(result: Result<T, E>): result is Ok<T> {
  return result.ok;
}

/** Type guard for `Err`. */
export function isErr<T, E>(result: Result<T, E>): result is Err<E> {
  return !result.ok;
}

/** Transforms the value inside an `Ok` result, passing `Err` through unchanged. */
export function mapResult<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> {
  return result.ok ? ok(fn(result.value)) : result;
}

/** Returns the `Ok` value or a fallback when `Err`. */
export function unwrapOr<T, E>(result: Result<T, E>, fallback: T): T {
  return result.ok ? result.value : fallback;
}
