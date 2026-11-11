import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';
import { Session } from './session';

/**
 * Clones outgoing API requests to include `withCredentials: true` so the browser
 * automatically attaches HttpOnly cookies. No manual Authorization header is needed.
 * Retains 401 error handling to trigger session refresh when the access token expires.
 */
export const authInterceptor: HttpInterceptorFn = (request: HttpRequest<unknown>, next) => {
  const base = inject(API_BASE_URL).replace(/\/$/, '');
  const session = inject(Session);
  const apiUrl = base.startsWith('/') ? new URL(base, document.baseURI) : new URL(base);
  const target = new URL(request.url, document.baseURI);
  const isApi = target.origin === apiUrl.origin && target.pathname.startsWith(`${apiUrl.pathname}/`);
  const relativeApiPath = target.pathname.slice(apiUrl.pathname.length);
  const isAuthBoundary = relativeApiPath.startsWith('/auth/');
  const isRefreshRequest = relativeApiPath === '/auth/refresh';

  // Skip non-API requests (e.g. assets, external URLs)
  if (!isApi) return next(request);

  // Clone the request to include credentials (cookies) for cross-origin API calls
  const withCreds = request.clone({ withCredentials: true });

  // If access token is expired, refresh before proceeding. Do not recursively refresh
  // auth boundary calls such as /auth/me, /auth/logout, or /auth/refresh itself.
  if (!isAuthBoundary && session.accessTokenExpired && session.signedIn()) {
    return session.refresh().pipe(
      catchError(() => {
        session.expire();
        return throwError(() => new HttpErrorResponse({ status: 401 }));
      }),
      switchMap(refreshed => refreshed ? next(withCreds).pipe(
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 401) {
            session.expire();
          }
          return throwError(() => error);
        }),
      ) : throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' }))),
    );
  }

  return next(withCreds).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        isAuthBoundary ||
        isRefreshRequest
      ) return throwError(() => error);
      // On 401, attempt a token refresh and retry once
      return session.refresh().pipe(
        catchError(() => {
          session.expire();
          return throwError(() => error);
        }),
        switchMap(refreshed => refreshed ? next(withCreds).pipe(
          catchError((retryError: unknown) => {
            if (retryError instanceof HttpErrorResponse && retryError.status === 401) {
              session.expire();
            }
            return throwError(() => retryError);
          }),
        ) : throwError(() => error)),
      );
    }),
  );
};
