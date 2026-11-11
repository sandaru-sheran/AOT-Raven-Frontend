import { InjectionToken } from '@angular/core';

// Same-origin by default; deployments may provide a public API origin instead.
// This token must never contain credentials or provider URLs.
export const API_BASE_URL = new InjectionToken<string>('AOTR API base URL', {
  providedIn: 'root',
  factory: () => '/api/v1',
});