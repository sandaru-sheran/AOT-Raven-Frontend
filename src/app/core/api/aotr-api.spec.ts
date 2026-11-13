import { provideHttpClient } from '@angular/common/http';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { AotrApi } from './aotr-api';
import { ApiFailure, toApiFailure } from './api-error';

describe('AotrApi', () => {
  let api: AotrApi;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AotrApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('uses the actual versioned curriculum route and preserves typed response fields', async () => {
    const result = firstValueFrom(api.paths());
    const req = http.expectOne('/api/v1/curriculum/paths');
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 'id', code: 'AI', displayName: 'AI' }]);
    expect((await result)[0].code).toBe('AI');
  });

  it('posts dashboard generation requests and accepts primitive responses', async () => {
    const roles = firstValueFrom(api.generateCareerRoles());
    const rolesRequest = http.expectOne('/api/v1/career-sheet/roles/generate');
    expect(rolesRequest.request.method).toBe('POST');
    expect(rolesRequest.request.body).toEqual({});
    rolesRequest.flush('Security Analyst');
    expect(await roles).toBe('Security Analyst');

    const salary = firstValueFrom(api.calculateSalary('EUR'));
    const salaryRequest = http.expectOne('/api/v1/career-sheet/salary/calculate');
    expect(salaryRequest.request.method).toBe('POST');
    expect(salaryRequest.request.body).toEqual({ currency: 'EUR' });
    salaryRequest.flush(42000);
    expect(await salary).toBe(42000);
  });

  it('keeps cookie-only auth boundary calls free of JSON request bodies', async () => {
    const refresh = firstValueFrom(api.refresh());
    const refreshReq = http.expectOne('/api/v1/auth/refresh');
    expect(refreshReq.request.method).toBe('POST');
    expect(refreshReq.request.body).toBeNull();
    refreshReq.flush(null, { status: 200, statusText: 'OK' });
    await refresh;

    const logout = firstValueFrom(api.logout());
    const logoutReq = http.expectOne('/api/v1/auth/logout');
    expect(logoutReq.request.method).toBe('POST');
    expect(logoutReq.request.body).toBeNull();
    logoutReq.flush(null, { status: 204, statusText: 'No Content' });
    await logout;
  });

  it('imports pack content through the backend and does not guess an export route', async () => {
    const result = firstValueFrom(api.importPack('section-1', 'AOTR-PACK v1'));
    const req = http.expectOne('/api/v1/sections/section-1/packs/import');
    expect(req.request.body).toEqual({ content: 'AOTR-PACK v1' });
    req.flush({ id: 'pack-1', sectionId: 'section-1', revision: 1, retired: false, content: 'AOTR-PACK v1' });
    expect((await result).revision).toBe(1);
  });

  it('wires future BYOC prompt-generation endpoints without changing existing curriculum reads', async () => {
    const pathPrompt = firstValueFrom(api.buildPathPrompt({ topic: 'AI', description: 'Learn AI safely', domain: 'IT', capabilities: ['LAB'] }));
    const pathReq = http.expectOne('/api/v1/prompts/paths/build');
    expect(pathReq.request.method).toBe('POST');
    expect(pathReq.request.body).toEqual({ topic: 'AI', description: 'Learn AI safely', domain: 'IT', capabilities: ['LAB'] });
    pathReq.flush({ promptType: 'PATH', targetId: 'new', content: 'path prompt' });
    expect((await pathPrompt).content).toBe('path prompt');

    const subjectPrompt = firstValueFrom(api.buildSubjectPrompt('path 1'));
    http.expectOne('/api/v1/prompts/paths/path%201/subjects').flush({ promptType: 'SUBJECT', targetId: 'path 1', content: 'subject prompt' });
    expect((await subjectPrompt).content).toBe('subject prompt');

    const sectionPrompt = firstValueFrom(api.buildSectionPrompt('subject 1'));
    http.expectOne('/api/v1/prompts/subjects/subject%201/sections').flush({ promptType: 'SECTION', targetId: 'subject 1', content: 'section prompt' });
    expect((await sectionPrompt).content).toBe('section prompt');
  });

  it('wires future structured curriculum import endpoints', async () => {
    const path = firstValueFrom(api.importPath({ code: 'AI', displayName: 'AI', description: '', relatedCertificates: [], domain: 'IT', capabilities: ['LAB'] }));
    const pathReq = http.expectOne('/api/v1/paths/import');
    expect(pathReq.request.method).toBe('POST');
    expect(pathReq.request.body.capabilities).toEqual(['LAB']);
    pathReq.flush({ id: 'p1', code: 'AI', displayName: 'AI' });
    expect((await path).id).toBe('p1');

    const subjects = firstValueFrom(api.importSubjects('path 1', []));
    http.expectOne('/api/v1/paths/path%201/subjects/import').flush([]);
    expect(await subjects).toEqual([]);

    const sections = firstValueFrom(api.importSections('subject 1', []));
    http.expectOne('/api/v1/subjects/subject%201/sections/import').flush([]);
    expect(await sections).toEqual([]);
  });

  it('routes Quiz generation and exact result submission only through the AOTR API', async () => {
    const generated = firstValueFrom(api.generateAttempt('sec 1', 'quiz'));
    const create = http.expectOne('/api/v1/sections/sec%201/quiz');
    expect(create.request.method).toBe('POST');
    create.flush({ id: 'attempt-1', sectionId: 'sec 1', type: 'QUIZ', state: 'ACTIVE', currentItem: 'Explain the mechanism', resultLine: null });
    expect((await generated).currentItem).toContain('Explain');
    const submitted = firstValueFrom(api.submitAttempt('attempt-1', 'QUIZ_RESULT: score=4/5'));
    const submit = http.expectOne('/api/v1/sections/attempts/attempt-1/submit');
    expect(submit.request.body).toEqual({ resultLine: 'QUIZ_RESULT: score=4/5' });
    submit.flush({ id: 'attempt-1', state: 'CLEARED', resultLine: 'QUIZ_RESULT: score=4/5' });
    expect((await submitted).state).toBe('CLEARED');
  });

  it('uses owner-scoped audio and encounter routes without provider calls', async () => {
    const audio = firstValueFrom(api.audio('section-1'));
    http.expectOne('/api/v1/sections/section-1/audio').flush({ sectionId: 'section-1', accessTokensRemaining: 3, passed: false, penaltyLabRequired: false });
    expect((await audio).accessTokensRemaining).toBe(3);
    const verified = firstValueFrom(api.verifyAudio('section-1', 'local lab transcript'));
    const verify = http.expectOne('/api/v1/sections/section-1/audio');
    expect(verify.request.body).toEqual({ transcript: 'local lab transcript' });
    verify.flush({ sectionId: 'section-1', accessTokensRemaining: 2, passed: false });
    await verified;
    const suppressed = firstValueFrom(api.changeEncounter('encounter-1', 'SNOOZED'));
    http.expectOne('/api/v1/encounters/encounter-1/SNOOZED').flush({ id: 'encounter-1', state: 'SNOOZED' });
    expect((await suppressed).state).toBe('SNOOZED');
  });

  it('wires subject verification, challenge, and audio endpoints', async () => {
    const status = firstValueFrom(api.subjectVerification('s 1'));
    http.expectOne('/api/v1/subjects/s%201/verification').flush({ id: 's 1', verification: { cleared: false } });
    expect((await status).id).toBe('s 1');
    const attempts = firstValueFrom(api.subjectAttempts('s 1'));
    http.expectOne('/api/v1/subjects/s%201/attempts').flush([]);
    expect(await attempts).toEqual([]);
    const generated = firstValueFrom(api.generateSubjectAttempt('s 1', 'boss-fight'));
    const generate = http.expectOne('/api/v1/subjects/s%201/boss-fight');
    expect(generate.request.method).toBe('POST'); generate.flush({ id: 'a1', state: 'ACTIVE' }); await generated;
    const submitted = firstValueFrom(api.submitSubjectAttempt('a1', 'BOSS_RESULT: PASS'));
    const submit = http.expectOne('/api/v1/subjects/attempts/a1/submit');
    expect(submit.request.body).toEqual({ resultLine: 'BOSS_RESULT: PASS' }); submit.flush({ id: 'a1', state: 'CLEARED' }); await submitted;
    const audio = firstValueFrom(api.verifySubjectAudio('s 1', 'my explanation'));
    const verify = http.expectOne('/api/v1/subjects/s%201/audio');
    expect(verify.request.body).toEqual({ transcript: 'my explanation' }); verify.flush({ subjectId: 's 1', passed: true }); await audio;
  });

  for (const [status, kind] of [[400, 'validation'], [401, 'authentication'], [502, 'provider']] as const) {
    it(`maps ${status} to ${kind} without leaking server details`, async () => {
      const result = firstValueFrom(api.subjects()).catch((error: ApiFailure) => error);
      http.expectOne('/api/v1/curriculum/subjects').flush(
        { code: 'PROVIDER_UNAVAILABLE', message: 'secret internal detail', correlationId: 'trace-1' },
        { status, statusText: 'Error' },
      );
      const failure = await result as ApiFailure;
      expect(failure.kind).toBe(kind);
      expect(failure.message).not.toContain('secret internal detail');
      expect(failure.correlationId).toBe('trace-1');
    });
  }

  it('maps a request timeout separately from other transport errors', () => {
    expect(toApiFailure(new HttpErrorResponse({ status: 0, error: { name: 'TimeoutError' } })).kind).toBe('timeout');
    expect(toApiFailure(new HttpErrorResponse({ status: 0 })).kind).toBe('network');
  });

  it('preserves retry information on rate-limited responses', () => {
    const failure = toApiFailure(new HttpErrorResponse({ status: 429, headers: new HttpHeaders({ 'Retry-After': '15' }) }));
    expect(failure.kind).toBe('rate-limit');
    expect(failure.retryAfter).toBe('15');
  });
});