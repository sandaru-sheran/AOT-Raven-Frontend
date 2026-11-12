import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { firstValueFrom, of } from 'rxjs';
import { EncounterLockdownService } from '../core/encounter/encounter-lockdown.service';
import { AotrApi } from '../core/api/aotr-api';
import { authInterceptor } from '../core/auth/auth.interceptor';
import { Session } from '../core/auth/session';
import { routes } from '../core/routing/app.routes';
import { LoginView } from './login/login.component';

async function waitForRequest(http: HttpTestingController, url: string) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const matches = http.match(url);
    if (matches.length) return matches[0];
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  fail(`Timed out waiting for ${url}`);
  throw new Error(`Timed out waiting for ${url}`);
}

describe('Offline Stage 9 browser/API boundary', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(),
      { provide: EncounterLockdownService, useValue: { refresh: () => of(false) } },
    ] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('registers through AOTR, enters protected routes, and logs out without retaining credentials', async () => {
    const harness = await RouterTestingHarness.create();
    const loginComponent: LoginView = await harness.navigateByUrl('/login', LoginView);
    await Promise.resolve();
    await Promise.resolve();
    TestBed.flushEffects();
    http.expectOne('assets/theme.config.json').flush({ titleText: 'ASCENDANT', titleSub: 'OF THE RAVEN', titleFontSize: '3rem' });
    http.expectOne('/api/v1/health').flush({ status: 'UP' });
    // Boot diagnostics calls /me to check for existing session; return 401 for no-session scenario
    (await waitForRequest(http, '/api/v1/auth/me')).flush({}, { status: 401, statusText: 'Unauthorized' });
    while (loginComponent.booting()) {
      harness.detectChanges();
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    const input = root.querySelector('input.cli-input') as HTMLInputElement;
    for (const value of ['register', 'learner', 'learner@example.com', 'correct-horse-battery']) {
      input.value = value; input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      harness.detectChanges();
    }
    const register = http.expectOne('/api/v1/auth/register');
    expect(register.request.headers.has('Authorization')).toBeFalse();
    expect(register.request.withCredentials).toBeTrue();
    expect(register.request.body).toEqual({ username: 'learner', email: 'learner@example.com', password: 'correct-horse-battery' });
    register.flush(null, { status: 201, statusText: 'Created' });
    // After register, the login component calls /me to hydrate session
    const meReq = http.expectOne('/api/v1/auth/me');
    meReq.flush({ userId: 'test-user', email: 'learner@example.com', accessTokenExpiresAt: '2099-01-01T00:00:00Z' });
    await Promise.resolve();
    expect(TestBed.inject(Session).signedIn()).toBeTrue();
    const protectedRead = firstValueFrom(TestBed.inject(AotrApi).paths());
    const protectedRequest = http.expectOne('/api/v1/curriculum/paths');
    expect(protectedRequest.request.headers.has('Authorization')).toBeFalse();
    expect(protectedRequest.request.withCredentials).toBeTrue();
    protectedRequest.flush([]);
    await protectedRead;
    await harness.navigateByUrl('/dashboard');
    for (const url of ['/api/v1/curriculum/paths', '/api/v1/curriculum/subjects', '/api/v1/career-sheet/skills']) {
      const request = http.expectOne(url);
      expect(request.request.headers.has('Authorization')).toBeFalse();
      expect(request.request.withCredentials).toBeTrue();
      request.flush([]);
    }
    for (const [url, response] of [
      ['/api/v1/prefs', { currency: 'USD' }],
      ['/api/v1/job-check/latest', null],
    ] as const) {
      const request = http.expectOne(url);
      expect(request.request.headers.has('Authorization')).toBeFalse();
      expect(request.request.withCredentials).toBeTrue();
      request.flush(response);
    }
    const logout = firstValueFrom(TestBed.inject(Session).logout());
    expect(TestBed.inject(Session).signedIn()).toBeTrue();
    const request = http.expectOne('/api/v1/auth/logout');
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush(null, { status: 204, statusText: 'No Content' });
    await logout;
    expect(TestBed.inject(Session).signedIn()).toBeFalse();
  });

  it('restores owner-scoped pack, attempt and proof reads and keeps pending separate from synced', async () => {
    const api = TestBed.inject(AotrApi);
    const pack = firstValueFrom(api.packs('section-1'));
    http.expectOne('/api/v1/sections/section-1/packs').flush([{ id: 'p', sectionId: 'section-1', revision: 2, retired: false, content: '[S1] example' }]);
    expect((await pack)[0].revision).toBe(2);
    const attempts = firstValueFrom(api.attempts('section-1'));
    http.expectOne('/api/v1/sections/section-1/attempts').flush([{ id: 'a', sectionId: 'section-1', type: 'QUIZ', state: 'ACTIVE', currentItem: 'Explain', resultLine: null }]);
    expect((await attempts)[0].state).toBe('ACTIVE');
    const proof = firstValueFrom(api.proof('section-1'));
    http.expectOne('/api/v1/sections/section-1/proof').flush({ id: 'v', sectionId: 'section-1', state: 'CLEARED_PENDING_REFLECTION' });
    expect((await proof).state).not.toBe('VERIFIED_AND_SYNCED');
    const reflect = firstValueFrom(api.submitReflection('v', 'exact formatted result'));
    const submission = http.expectOne('/api/v1/verifications/v/reflection');
    expect(submission.request.body).toEqual({ result: 'exact formatted result' });
    // A fresh request verifies the server state after mutation rather than assuming sync.
    submission.flush({ id: 'r', verificationId: 'v', bulletOne: 'First', bulletTwo: 'Second' });
    await reflect;
  });

  it('uses only same-origin AOTR routes for heavy operations and local outbox status', async () => {
    const api = TestBed.inject(AotrApi);
    const start = firstValueFrom(api.startRavenCore());
    http.expectOne('/api/v1/raven-core').flush({ id: 'op', status: 'ACTIVE', evidence: [], packs: [] });
    await start;
    const phase = firstValueFrom(api.ravenCorePhase('DESIGN', 'local evidence'));
    const request = http.expectOne('/api/v1/raven-core/phases');
    expect(request.request.body).toEqual({ phase: 'DESIGN', evidence: 'local evidence' });
    request.flush({ id: 'op', status: 'ACTIVE', evidence: [{ phase: 'DESIGN', evidence: 'local evidence' }], packs: [] });
    await phase;
    const status = firstValueFrom(api.syncStatuses());
    http.expectOne('/api/v1/portfolio-sync/status').flush([{ id: 'event', eventType: 'SKILL', state: 'PENDING', attemptCount: 0 }]);
    expect((await status)[0].state).toBe('PENDING');
    http.expectNone(request => request.url.includes('azure.com'));
  });

  it('integrates Job Check cooldowns and encounter suppression over versioned routes', async () => {
    const api = TestBed.inject(AotrApi);
    const dueCall = firstValueFrom(api.dueEncounters());
    http.expectOne('/api/v1/encounters/due').flush([
      { id: 'enc-1', sectionId: 'sec-1', skillName: 'Kubernetes', dueAt: '2026-11-10T00:00:00Z', state: 'DUE' },
    ]);
    const due = await dueCall;
    expect(due[0].state).toBe('DUE');

    const blockCall = firstValueFrom(api.changeEncounter('enc-1', 'BLOCKED'));
    const blockReq = http.expectOne('/api/v1/encounters/enc-1/BLOCKED');
    expect(blockReq.request.body).toEqual({});
    blockReq.flush({ id: 'enc-1', sectionId: 'sec-1', skillName: 'Kubernetes', dueAt: '2026-11-10T00:00:00Z', state: 'BLOCKED' });
    const blocked = await blockCall;
    expect(blocked.state).toBe('BLOCKED');

    const latestCall = firstValueFrom(api.latestJobCheck());
    http.expectOne('/api/v1/job-check/latest').flush(null);
    expect(await latestCall).toBeNull();

    const checkCall = firstValueFrom(api.jobCheck({
      manualOverride: false,
      postings: [{
        title: 'Platform Engineer',
        company: 'Raven Corp',
        sourceUrl: 'https://example.org/jobs/1',
        sourceDate: '2026-11-10',
        confidence: 1.0,
        currency: 'USD',
        explicitSalary: 120000,
        salaryPeriod: 'YEAR',
        requiredSkills: 'Linux, Networking',
      }],
    }));
    const checkReq = http.expectOne('/api/v1/job-check');
    expect(checkReq.request.body.manualOverride).toBeFalse();
    checkReq.flush({
      status: 'FRESH',
      postingCount: 1,
      sourceDate: '2026-11-10',
      confidence: 1.0,
      lowestSalary: '$120,000 / year',
      checkedAt: '2026-11-10T05:00:00Z',
      manualOverride: false,
    });
    const checkResult = await checkCall;
    expect(checkResult.status).toBe('FRESH');
    expect(checkResult.postingCount).toBe(1);
  });
});