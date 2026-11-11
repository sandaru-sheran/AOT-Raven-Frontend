import { ApiFailure } from '../core/api/api-error';

export function failureMessage(error: unknown): string {
  return error instanceof ApiFailure ? error.message : 'The request could not be completed.';
}