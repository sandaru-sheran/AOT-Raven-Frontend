import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, defer, finalize, map, Observable, of, shareReplay, tap, throwError } from 'rxjs';
import { AotrApi } from '../api/aotr-api';
import { SessionResponse } from '../../shared/models/api.models';

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly api = inject(AotrApi);
  private readonly router = inject(Router);
  private readonly sessionData = signal<SessionResponse | null>(null);
  private refreshing: Observable<boolean> | null = null;
  private generation = 0;

  /** Whether the user currently has a valid session. */
  readonly signedIn = computed(() => this.sessionData() !== null);

  /** User identity from the backend session check. */
  get userId(): string | null { return this.sessionData()?.userId ?? null; }

  get email(): string | null { return this.sessionData()?.email ?? null; }

  /** Whether the access token represented by this session has expired. */
  get accessTokenExpired(): boolean {
    const expires = this.sessionData()?.accessTokenExpiresAt;
    return !expires || !Number.isFinite(Date.parse(expires)) || Date.parse(expires) <= Date.now();
  }

  /**
   * Hydrate session state from the backend.
   * Called on application boot and after login/register/refresh.
   */
  hydrate(): Observable<boolean> {
    return this.api.me().pipe(
      tap(response => this.sessionData.set(response)),
      map(() => true),
      catchError(() => {
        this.sessionData.set(null);
        return of(false);
      }),
    );
  }

  /**
   * Accept a session response directly (used internally after hydration).
   */
  accept(response: SessionResponse): void {
    this.generation++;
    this.refreshing = null;
    this.sessionData.set(response);
  }

  /**
   * Refresh the session by calling the backend refresh endpoint.
   * The backend rotates the cookies; we re-hydrate via /me afterward.
   */
  refresh(): Observable<boolean> {
    if (this.refreshing) return this.refreshing;
    const generation = this.generation;
    const request = defer(() => this.api.refresh()).pipe(
      tap(() => {
        if (this.generation !== generation) return;
      }),
      map(() => true),
      catchError(error => {
        if (this.generation !== generation) return of(false);
        return throwError(() => error);
      }),
      finalize(() => { if (this.refreshing === request) this.refreshing = null; }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.refreshing = request;
    return request.pipe(
      tap(() => {
        // After successful refresh, re-hydrate session state
        if (this.generation === generation) {
          this.api.me().subscribe({
            next: response => this.sessionData.set(response),
            error: () => { /* refresh succeeded but /me failed — keep existing state */ },
          });
        }
      }),
      map(() => this.generation === generation),
    );
  }

  clear(): void {
    this.generation++;
    this.refreshing = null;
    this.sessionData.set(null);
  }

  expire(): void {
    if (!this.signedIn()) return;
    this.clear();
    void this.router.navigate(['/login']);
  }

  logout(): Observable<void> {
    return this.api.logout().pipe(
      tap(() => {
        this.clear();
        void this.router.navigate(['/login']);
      }),
    );
  }
}