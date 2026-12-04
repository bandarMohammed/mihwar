import { ApiError } from './api-error';

/** Runs `fn` and returns the ApiError it threw (fails the test if nothing or something else was thrown). */
export function thrownApiError(fn: () => unknown): ApiError {
  try {
    fn();
  } catch (e) {
    if (e instanceof ApiError) return e;
    throw e;
  }
  throw new Error('expected an ApiError but nothing was thrown');
}
