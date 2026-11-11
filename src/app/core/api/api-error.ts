import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorResponse } from '../../shared/models/api.models';

export type ApiFailureKind =
  | 'validation' | 'authentication' | 'authorization' | 'missing' | 'conflict'
  | 'rate-limit' | 'provider' | 'timeout' | 'network' | 'server';

export class ApiFailure extends Error {
  constructor(
    readonly kind: ApiFailureKind,
    message: string,
    readonly status: number,
    readonly correlationId: string | null,
    readonly retryAfter: string | null,
  ) {
    super(message);
    this.name = 'ApiFailure';
  }
}

export function toApiFailure(response: HttpErrorResponse): ApiFailure {
  const body = response.error as Partial<ApiErrorResponse> | null;
  const code = body && typeof body === 'object' && typeof body.code === 'string' ? body.code : '';
  const correlationId = body && typeof body === 'object' && typeof body.correlationId === 'string'
    ? body.correlationId : null;
  const retryAfter = response.headers?.get('Retry-After') ?? null;
  let kind: ApiFailureKind = 'server';
  if (response.status === 0) kind = response.error?.name === 'TimeoutError' ? 'timeout' : 'network';
  else if (response.status === 400) kind = 'validation';
  else if (response.status === 401) kind = 'authentication';
  else if (response.status === 403) kind = 'authorization';
  else if (response.status === 404) kind = 'missing';
  else if (response.status === 409) kind = 'conflict';
  else if (response.status === 429) kind = 'rate-limit';
  else if (response.status === 502 || response.status === 503 || code === 'PROVIDER_UNAVAILABLE') kind = 'provider';
  else if (response.status === 504 || code === 'PROVIDER_TIMEOUT') kind = 'timeout';
  const messages: Record<ApiFailureKind, string> = {
    validation: 'The request contains invalid values.',
    authentication: 'Authentication is required.',
    authorization: 'Access denied.',
    missing: 'The requested resource was not found.',
    conflict: 'The requested change is not allowed.',
    'rate-limit': 'Too many requests. Please wait and retry.',
    provider: 'The external service is unavailable.',
    timeout: 'The request timed out. Please retry later.',
    network: 'The API could not be reached.',
    server: 'The request could not be completed.',
  };
  return new ApiFailure(kind, messages[kind], response.status, correlationId, retryAfter);
}