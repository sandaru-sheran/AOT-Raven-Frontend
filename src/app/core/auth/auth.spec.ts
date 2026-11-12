import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { firstValueFrom } from 'rxjs';
import { of } from 'rxjs';
import { EncounterLockdownService } from '../encounter/encounter-lockdown.service';
import { AotrApi } from '../api/aotr-api';
import { routes } from '../routing/app.routes';
import { authInterceptor } from './auth.interceptor';
import { Session } from './session';
import { LoginView } from '../../features/login/login.component';

const sessionData = {
  userId: 'test-user-id',
  email: 'user@example.com',
  accessTokenExpiresAt: '2099-11-10T10:00:00Z',
};

async function waitForRequest(http: HttpTestingController, url: string) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const matches = http.match(url);
    if (matches.length) return matches[0];
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  fail(`Timed out waiting for ${url}`);
  throw new Error(`Timed out waiting for ${url}`);
}

describe('Session boundary', () => {
  let session: Session;
  let http: HttpTestingController;
  let api: AotrApi;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideRouter(routes),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: EncounterLockdownService, useValue: { refresh: () => of(false) } },
    ] });
    session = TestBed.inject(Session);
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(AotrApi);
  });
  afterEach(() => http.verify());

  it('guards protected routes when there is no in-memory session', async () => {
    const harness = await RouterTestingHarness.create();
    const loginComponent: LoginView = await harness.navigateByUrl('/career-sheet', LoginView);
    await Promise.resolve();
    await Promise.resolve();
    TestBed.flushEffects();
    http.expectOne('assets/theme.config.json').flush({ titleText: 'ASCENDANT', titleSub: 'OF THE RAVEN', titleFontSize: '3rem' });
    http.expectOne('/api/v1/health').flush({ status: 'UP' });
    // Boot diagnostics calls /me to check for existing session; return 401 for no-session scenario
    const me = await waitForRequest(http, '/api/v1/auth/me');
    me.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(TestBed.inject(Router).url).toBe('/login');
    while (loginComponent.booting()) {
      harness.detectChanges();
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain("Type 'login', 'register', or 'help'");
  });

  it('redirects signed-in users away from login without a redirect loop', async () => {
    session.accept(sessionData);
    const harness = await RouterTestingHarness.create();
    const navigation = harness.navigateByUrl('/login');
    await Promise.resolve();
    await Promise.resolve();
    TestBed.flushEffects();
    await navigation;
    expect(TestBed.inject(Router).url).toBe('/dashboard');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Overview');
    for (const url of ['/api/v1/curriculum/paths', '/api/v1/curriculum/subjects', '/api/v1/career-sheet/skills']) {
      const req = http.expectOne(url);
      expect(req.request.withCredentials).toBeTrue();
      req.flush([]);
    }
    for (const [url, response] of [
      ['/api/v1/prefs', { currency: 'USD' }],
      ['/api/v1/job-check/latest', null],
    ] as const) {
      const req = http.expectOne(url);
      expect(req.request.withCredentials).toBeTrue();
      req.flush(response);
    }
  });

  it('does not attach Authorization headers and includes withCredentials on API requests', async () => {
    session.accept(sessionData);
    const protectedCall = firstValueFrom(TestBed.inject(HttpClient).get('/api/v1/curriculum/paths'));
    const protectedRequest = http.expectOne('/api/v1/curriculum/paths');
    expect(protectedRequest.request.headers.has('Authorization')).toBeFalse();
    expect(protectedRequest.request.withCredentials).toBeTrue();
    protectedRequest.flush([]);
    await protectedCall;
  });

  it('includes withCredentials on auth endpoints', async () => {
    const auth = firstValueFrom(api.login('user@example.com', 'password'));
    const login = http.expectOne('/api/v1/auth/login');
    expect(login.request.withCredentials).toBeTrue();
    expect(login.request.body).toEqual({
      username: 'user@example.com',
      email: 'user@example.com',
      password: 'password',
    });
    login.flush(null, { status: 200, statusText: 'OK' });
    await auth;
  });

  it('does not include withCredentials on external origins', async () => {
    const external = firstValueFrom(TestBed.inject(HttpClient).get('https://example.org/data'));
    const request = http.expectOne('https://example.org/data');
    expect(request.request.withCredentials).toBeFalse();
    request.flush({});
    await external;
  });

  it('refreshes expired access before a protected request', async () => {
    session.accept({ ...sessionData, accessTokenExpiresAt: '2000-01-01T00:00:00Z' });
    const outcome = firstValueFrom(api.subjects());
    http.expectNone('/api/v1/curriculum/subjects');
    const refresh = http.expectOne('/api/v1/auth/refresh');
    expect(refresh.request.body).toBeNull();
    refresh.flush(null, { status: 200, statusText: 'OK' });
    const meReq = http.expectOne('/api/v1/auth/me');
    meReq.flush(sessionData);
    const request = http.expectOne('/api/v1/curriculum/subjects');
    expect(request.request.withCredentials).toBeTrue();
    request.flush([]);
    expect(await outcome).toEqual([]);
  });

  it('clears locally after refresh failure without retrying protected requests', async () => {
    session.accept(sessionData);
    const outcome = firstValueFrom(api.subjects()).catch(() => 'rejected');
    http.expectOne('/api/v1/curriculum/subjects').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/v1/auth/refresh').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(await outcome).toBe('rejected');
    expect(session.signedIn()).toBeFalse();
    http.expectNone('/api/v1/curriculum/subjects');
  });

  it('cannot restore a logged-out session from a late refresh response', async () => {
    session.accept(sessionData);
    const outcome = firstValueFrom(api.subjects()).catch(() => 'rejected');
    http.expectOne('/api/v1/curriculum/subjects').flush({}, { status: 401, statusText: 'Unauthorized' });
    const refresh = http.expectOne('/api/v1/auth/refresh');
    const logout = firstValueFrom(session.logout());
    http.expectOne('/api/v1/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await logout;
    refresh.flush(null, { status: 200, statusText: 'OK' });
    http.expectNone('/api/v1/auth/me');
    http.expectNone('/api/v1/curriculum/subjects');
    expect(await outcome).toBe('rejected');
    expect(session.signedIn()).toBeFalse();
  });

  it('does not attach credentials to a lookalike API origin', async () => {
    session.accept(sessionData);
    const outcome = firstValueFrom(TestBed.inject(HttpClient).get('https://example.org/api/v1/curriculum/paths'));
    const request = http.expectOne('https://example.org/api/v1/curriculum/paths');
    expect(request.request.withCredentials).toBeFalse();
    request.flush([]);
    await outcome;
  });

  it('retries a 401 exactly once after refresh', async () => {
    session.accept(sessionData);
    const result = firstValueFrom(api.verifiedSkills());
    const first = http.expectOne('/api/v1/career-sheet/skills');
    expect(first.request.headers.has('Authorization')).toBeFalse();
    first.flush({}, { status: 401, statusText: 'Unauthorized' });
    const refresh = http.expectOne('/api/v1/auth/refresh');
    expect(refresh.request.body).toBeNull();
    refresh.flush(null, { status: 200, statusText: 'OK' });
    const meReq = http.expectOne('/api/v1/auth/me');
    meReq.flush(sessionData);
    const retried = http.expectOne('/api/v1/career-sheet/skills');
    expect(retried.request.withCredentials).toBeTrue();
    retried.flush([]);
    expect(await result).toEqual([]);
  });

  it('clears credentials after a terminal 401 without a third attempt', async () => {
    session.accept(sessionData);
    const outcome = firstValueFrom(api.subjects()).catch(() => 'rejected');
    http.expectOne('/api/v1/curriculum/subjects').flush({}, { status: 401, statusText: 'Unauthorized' });
    const refresh = http.expectOne('/api/v1/auth/refresh');
    refresh.flush(null, { status: 200, statusText: 'OK' });
    const meReq = http.expectOne('/api/v1/auth/me');
    meReq.flush(sessionData);
    http.expectOne('/api/v1/curriculum/subjects').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(await outcome).toBe('rejected');
    expect(session.signedIn()).toBeFalse();
    http.expectNone('/api/v1/auth/refresh');
  });

  it('does not retry or refresh on non-401 provider failures', async () => {
    session.accept(sessionData);
    const outcome = firstValueFrom(api.subjects()).catch(() => 'rejected');
    http.expectOne('/api/v1/curriculum/subjects').flush({}, { status: 502, statusText: 'Unavailable' });
    expect(await outcome).toBe('rejected');
    http.expectNone('/api/v1/auth/refresh');
    expect(session.signedIn()).toBeTrue();
  });

  it('clears locally after backend logout succeeds', async () => {
    session.accept(sessionData);
    const outcome = firstValueFrom(session.logout());
    expect(session.signedIn()).toBeTrue();
    const request = http.expectOne('/api/v1/auth/logout');
    expect(request.request.headers.has('Authorization')).toBeFalse();
    expect(request.request.body).toBeNull();
    request.flush(null, { status: 204, statusText: 'No Content' });
    await outcome;
    expect(session.signedIn()).toBeFalse();
  });

  it('hydrates session from /me endpoint', async () => {
    const hydrated = firstValueFrom(session.hydrate());
    const req = http.expectOne('/api/v1/auth/me');
    req.flush(sessionData);
    expect(await hydrated).toBeTrue();
    expect(session.signedIn()).toBeTrue();
    expect(session.email).toBe('user@example.com');
  });

  it('clears session when /me returns 401', async () => {
    const hydrated = firstValueFrom(session.hydrate());
    const req = http.expectOne('/api/v1/auth/me');
    req.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(await hydrated).toBeFalse();
    expect(session.signedIn()).toBeFalse();
  });
});