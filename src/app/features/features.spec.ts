import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../core/api/aotr-api';
import { ApiFailure } from '../core/api/api-error';
import { Dashboard } from './dashboard/dashboard.component';
import { SubjectLibraryView } from './subject-library/subject-library.component';
import { SectionView } from './section/section.component';
import { CareerView } from './career/career.component';
import { EncounterView } from './encounters/encounters.component';
import { BuilderView } from './builder/builder.component';
import { CertificateView } from './certificates/certificates.component';

describe('Terminal feature views', () => {
  const api = jasmine.createSpyObj<AotrApi>('AotrApi', [
    'paths', 'subjects', 'sections', 'verifiedSkills', 'dueEncounters', 'certificates', 'certificateEvidence', 'preferences', 'latestJobCheck',
    'createSection', 'createSubject', 'updateSubject', 'importPack', 'generateAttempt', 'changeEncounter', 'audio',
    'packs', 'attempts', 'proof', 'reflection', 'semiFinal', 'syncStatuses',
    'subjectAttempts', 'subjectAudio', 'subjectVerification', 'generateCareerRoles', 'calculateSalary',
  ]);
  beforeEach(() => {
    api.paths.and.returnValue(of([{ id: 'p1', code: 'AI', displayName: 'AI', description: '', relatedCertificates: [] }]));
    api.subjects.and.returnValue(of([]));
    api.sections.and.returnValue(of([]));
    api.subjectAttempts.and.returnValue(of([]));
    api.subjectAudio.and.returnValue(of({ subjectId: 'id', passed: false, resultLine: null }));
    api.subjectVerification.and.callFake(id => of({
      id, pathId: 'p1', name: 'Owned', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE',
      verification: { quizPassed: false, bossFightPassed: false, audioPassed: false, cleared: false, loreUnlocked: false, unlocked: true },
    }));
    api.verifiedSkills.and.returnValue(of([]));
    api.preferences.and.returnValue(of({ executionMode: 'EXTERNAL_CHATBOT_FREE', currency: 'USD', inputMode: 'MOUSE_ENABLED', speechRecognition: 'DISABLED' }));
    api.latestJobCheck.and.returnValue(of(null));
    api.dueEncounters.and.returnValue(of([]));
    api.certificateEvidence.and.returnValue(of([]));
    api.audio.and.returnValue(throwError(() => new ApiFailure('missing', 'The requested resource was not found.', 404, null, null)));
    api.packs.and.returnValue(of([]));
    api.attempts.and.returnValue(of([]));
    api.proof.and.returnValue(throwError(() => new ApiFailure('missing', 'The requested resource was not found.', 404, null, null)));
    api.semiFinal.and.returnValue(throwError(() => new ApiFailure('missing', 'The requested resource was not found.', 404, null, null)));
    api.syncStatuses.and.returnValue(of([]));
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), { provide: AotrApi, useValue: api },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: (name: string) => name === 'pathCode' ? 'AI' : 'id' } }, paramMap: of({}) } },
    ] });
  });

  it('keeps baseline locked and never counts unverified skills', () => {
    api.verifiedSkills.and.returnValue(of([
      { id: 's1', sectionId: 'a', skillName: 'Baseline', path: 'AI', verified: false, lockedBaseline: true, verifiedAt: null },
      { id: 's2', sectionId: 'b', skillName: 'Checked', path: 'AI', verified: true, lockedBaseline: false, verifiedAt: '2026-11-09T00:00:00Z' },
    ]));
    const fixture = TestBed.createComponent(Dashboard); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toBe('Overview');
    expect(fixture.nativeElement.querySelector('.rv-page-head .workspace-eyebrow')?.textContent).toBe('DASHBOARD / OVERVIEW');
    expect(fixture.nativeElement.querySelector('.rv-page-head p.rv-text')?.textContent).toBe('High-level system telemetry. Monitor your overall learning progress, track active objectives, and review your current skill metrics at a glance.');
    expect(fixture.nativeElement.querySelector('[aria-label="Verified skills"]')?.textContent).toContain('Checked');
    expect(fixture.nativeElement.querySelector('[aria-label="Verified skills"]')?.textContent).not.toContain('Baseline');
    expect(fixture.nativeElement.querySelector('[aria-label="Encounter"]')?.textContent?.trim()).toBe('Encounter');
  });

  it('uses the Forge header and green secondary cards without warning UI', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('section.workspace-card')).toHaveSize(4);
    expect(page.querySelectorAll('section.workspace-card--topic')).toHaveSize(1);
    expect(page.querySelector('.workspace-card--topic .workspace-copy--secondary')).not.toBeNull();
    const headings = page.querySelectorAll<HTMLButtonElement>('.workspace-heading--section button.rv-hd.title');
    expect(headings).toHaveSize(3);
    expect(Array.from(headings, heading => heading.textContent?.trim())).toEqual(['›Add Path', '›Add Subject', '›Add Section']);
    expect(getComputedStyle(headings[0]).color).toBe('rgb(255, 255, 255)');
    expect(getComputedStyle(headings[0]).fontSize).toBe('22px');
    expect(page.querySelector('.warning, .workspace-card--warning')).toBeNull();
  });

  it('keeps only the certificate header as a title card', () => {
    api.certificates.and.returnValue(of([]));
    const fixture = TestBed.createComponent(CertificateView); fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('section.workspace-card--topic')).toHaveSize(1);
    expect(page.querySelector('.workspace-card--topic .workspace-copy--secondary')).not.toBeNull();
    expect(page.querySelector('section.workspace-card:not(.workspace-card--topic) h2')?.textContent).toBe('Recorded evidence');
  });

  it('lists up to five recent verified skills and links paths to the Library without expanding', () => {
    api.verifiedSkills.and.returnValue(of(Array.from({ length: 7 }, (_, index) => ({
      id: `skill-${index}`, sectionId: 'section', skillName: `Verified ${index}`, path: 'AI',
      verified: true, lockedBaseline: false, verifiedAt: `2026-11-${String(index + 1).padStart(2, '0')}T00:00:00Z`,
    }))));
    const fixture = TestBed.createComponent(Dashboard); fixture.detectChanges();
    const skills = fixture.nativeElement.querySelectorAll('[aria-label="Verified skills"] li');
    expect(skills.length).toBe(5);
    expect(skills[0].textContent).toContain('Verified 6');
    const path = fixture.nativeElement.querySelector('.dashboard-path') as HTMLAnchorElement;
    expect(path.getAttribute('href')).toBe('/subjects');
    expect(path.querySelector('button, .rv-chev')).toBeNull();
  });

  it('renders source-backed salary without inventing a currency conversion', () => {
    api.latestJobCheck.and.returnValue(of({
      id: 'check', status: 'CHECKED', checkedAt: '2026-11-12T00:00:00Z', manualOverride: false,
      sourceUrl: 'https://example.com/job', sourceDate: '2026-11-12', confidence: 1,
      lowestSalary: 'USD 42000', postingCount: 1,
    }));
    const fixture = TestBed.createComponent(Dashboard); fixture.detectChanges();
    const salary = fixture.nativeElement.querySelector('[aria-label="Minimum possible salary"]') as HTMLElement;
    expect(salary.textContent).toContain('USD 42000');
    const select = salary.querySelector('select') as HTMLSelectElement;
    select.value = 'EUR'; select.dispatchEvent(new Event('change')); fixture.detectChanges();
    expect(salary.textContent).toContain('USD 42000');
    expect(salary.textContent).toContain('Currency conversion is not available yet');
  });

  it('generates career roles and shows errors without dropping the previous result', () => {
    const pending = new Subject<string>();
    api.generateCareerRoles.and.returnValue(pending);
    const fixture = TestBed.createComponent(Dashboard); fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('[aria-label="Eligible career roles"]') as HTMLElement;
    const generate = card.querySelector('button') as HTMLButtonElement;
    expect(generate.textContent).toContain('[ Generate Roles ]');
    generate.click(); fixture.detectChanges();
    expect(api.generateCareerRoles).toHaveBeenCalledTimes(1);
    expect(generate.disabled).toBeTrue();
    pending.next('Security Analyst'); pending.complete(); fixture.detectChanges();
    expect(card.textContent).toContain('Security Analyst');
    api.generateCareerRoles.and.returnValue(throwError(() => new Error('failure')));
    generate.click(); fixture.detectChanges();
    expect(card.textContent).toContain('Security Analyst');
    expect(card.querySelector('[role="alert"]')?.textContent).toContain('The request could not be completed.');
  });

  it('calculates salary in the selected currency without treating it as a source-backed job check', () => {
    const pending = new Subject<number>();
    api.calculateSalary.and.returnValue(pending);
    const fixture = TestBed.createComponent(Dashboard); fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('[aria-label="Minimum possible salary"]') as HTMLElement;
    const select = card.querySelector('select') as HTMLSelectElement;
    select.value = 'EUR'; select.dispatchEvent(new Event('change')); fixture.detectChanges();
    const calculate = card.querySelector('button') as HTMLButtonElement;
    calculate.click(); fixture.detectChanges();
    expect(api.calculateSalary).toHaveBeenCalledWith('EUR');
    expect(calculate.disabled).toBeTrue();
    pending.next(45000); pending.complete(); fixture.detectChanges();
    expect(card.textContent).toContain('EUR 45000 (calculated estimate)');
    select.value = 'GBP'; select.dispatchEvent(new Event('change')); fixture.detectChanges();
    expect(card.textContent).not.toContain('EUR 45000');
    expect(card.textContent).toContain('Not available');
  });

  it('copies role and salary prompts using only verified skills', async () => {
    api.verifiedSkills.and.returnValue(of([
      { id: 'a', sectionId: 'a', skillName: 'Security', path: 'AI', verified: true, lockedBaseline: false, verifiedAt: null },
      { id: 'b', sectionId: 'b', skillName: 'Hidden baseline', path: 'AI', verified: false, lockedBaseline: true, verifiedAt: null },
    ]));
    const writeText = jasmine.createSpy('writeText').and.resolveTo();
    spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({ writeText } as unknown as Clipboard);
    const fixture = TestBed.createComponent(Dashboard); fixture.detectChanges();
    const cards = fixture.nativeElement.querySelectorAll('.dashboard-overview-grid > section') as NodeListOf<HTMLElement>;
    (cards[0].querySelectorAll('button')[1] as HTMLButtonElement).click();
    await fixture.whenStable(); fixture.detectChanges();
    expect(writeText.calls.mostRecent().args[0]).toContain('Security');
    expect(writeText.calls.mostRecent().args[0]).not.toContain('Hidden baseline');
    expect(cards[0].querySelector('[role="status"]')?.textContent).toContain('copied');
    (cards[1].querySelectorAll('button')[1] as HTMLButtonElement).click();
    await fixture.whenStable(); fixture.detectChanges();
    expect(writeText.calls.mostRecent().args[0]).toContain('USD');
    expect(writeText.calls.mostRecent().args[0]).toContain('job postings');
  });

  it('filters owned subjects by Path independent of request ordering', () => {
    api.subjects.and.returnValue(of([
      { id: 'one', pathId: 'p1', name: 'Owned', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'OUTSIDE', description: '', weight: 1, skills: [], quizPrompt: '', bossFightPrompt: '', lore: '', relatedCertificates: [], orderIndex: 0 },
      { id: 'two', pathId: 'p2', name: 'Other', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE', description: '', weight: 1, skills: [], quizPrompt: '', bossFightPrompt: '', lore: '', relatedCertificates: [], orderIndex: 0 },
    ]));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.rv-page-head .workspace-eyebrow')?.textContent).toBe('LIBRARY / INDEX');
    expect(fixture.nativeElement.querySelector('.rv-page-head p.rv-text')?.textContent).toBe('Your core knowledge repository. Navigate structured learning paths, explore subjects, and stream integrated video modules to upgrade your skills.');
    expect(fixture.nativeElement.querySelector('app-learning-cards .rv-hd.title')?.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.querySelector('app-learning-cards .rv-list-button')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Save placement');
  });

  it('keeps placement metadata read-only in the student Library', () => {
    api.subjects.and.returnValue(of([{ id: 'id', pathId: 'p1', name: 'Owned', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE', description: '', weight: 1, skills: [], quizPrompt: '', bossFightPrompt: '', lore: '', relatedCertificates: [], orderIndex: 0 }]));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-learning-cards .rv-hd.title')?.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.querySelector('select[name="pathPlacement"]')).toBeNull();
    expect(api.updateSubject).not.toHaveBeenCalled();
  });

  it('does not expose edit controls for cleared Sections', () => {
    api.sections.and.returnValue(of([{ id: 's1', subjectId: 'id', sectionOrder: 100, skillKey: 'locked', skillName: 'Locked', cleared: true, sectionName: 'Locked', resourceUrls: [], optionalSkill: null, orderIndex: 0 }]));
    api.subjects.and.returnValue(of([{ id: 'id', pathId: 'p1', name: 'Owned', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE', description: '', weight: 1, skills: [], quizPrompt: '', bossFightPrompt: '', lore: '', relatedCertificates: [], orderIndex: 0 }]));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-learning-cards .rv-hd.title')?.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.querySelector('select[name="pathPlacement"]')).toBeNull();
  });

  it('renders imported Pack as text and never creates an embed', () => {
    api.importPack.and.returnValue(of({ id: 'pack', sectionId: 'id', revision: 1, retired: false, content: '<script>alert(1)</script> [S1]' }));
    const fixture = TestBed.createComponent(SectionView); fixture.detectChanges();
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = 'AOTR-PACK v1'; textarea.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit')); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('pre')?.textContent).toContain('<script>');
    expect(fixture.nativeElement.querySelector('script, iframe')).toBeNull();
  });

  it('does not display a verified claim when the Career API fails', () => {
    api.verifiedSkills.and.returnValue(throwError(() => new ApiFailure('network', 'The API could not be reached.', 0, null, null)));
    const fixture = TestBed.createComponent(CareerView); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('API could not be reached');
    expect(fixture.nativeElement.textContent).not.toContain('No verified skills yet');
  });

  it('renders empty tier cards without invented skills', () => {
    api.verifiedSkills.and.returnValue(of([]));
    const fixture = TestBed.createComponent(CareerView); fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('h1')?.textContent).toBe('Loadout');
    expect(page.querySelector('.rv-page-head .workspace-eyebrow')?.textContent).toBe('LOADOUT / SKILLS');
    expect(page.querySelector('.rv-page-head p.rv-text')?.textContent).toBe('Review your verified skill stack. Track your projected baseline salary and discover which career roles your current loadout unlocks.');
    expect(page.querySelector('[aria-label="Eligible career roles"]')?.textContent).toContain('Role eligibility is not available yet');
    expect(page.querySelector('[aria-label="Minimum possible salary"]')?.textContent).toContain('Not available');
    const tiers = page.querySelectorAll('section.rv-card.loadout-tier');
    expect(Array.from(tiers, card => card.querySelector('h3')?.textContent?.trim())).toEqual([
      'T4 · ARCHITECT', 'T3 · ADVANCED', 'T2 · INTERMEDIATE', 'T1 · BASIC',
    ]);
    expect(tiers).toHaveSize(4);
    expect(page.querySelectorAll('.loadout-tier li')).toHaveSize(4);
    expect(page.querySelector('.loadout-skills-head')?.textContent).toContain('0 verified');
    expect(page.querySelector('.loadout-tier')?.textContent).toContain('No verified skills in this tier yet.');
    expect(page.querySelectorAll('.loadout-tier .rv-sk')).toHaveSize(0);
    expect(page.querySelector('.loadout-tier .rv-legend')).toBeNull();
    expect(page.textContent).not.toContain('Local Portfolio queue');
    (page.querySelectorAll('.loadout-skills-head button')[1] as HTMLButtonElement).click(); fixture.detectChanges();
    expect(page.querySelector('[aria-label="Verified skill progression"]')?.textContent).toContain('No verified skills yet');
    expect(page.textContent).not.toContain('Sample');
    expect(api.syncStatuses).not.toHaveBeenCalled();
  });

  it('shows only verified skills and a source-backed minimum salary in Loadout', () => {
    api.subjects.and.returnValue(of([{ id: 'subject', pathId: 'p1', name: 'Owned', fusion: null,
      difficulty: null, studyHours: null, pathPlacement: 'INSIDE',
      skills: [{ name: 'Checked', tier: 'ADVANCED', description: 'Investigate production threats.' }] }]));
    api.verifiedSkills.and.returnValue(of([
      { id: 'baseline', sectionId: 'a', skillName: 'Unverified', path: 'AI', verified: false, lockedBaseline: true, verifiedAt: null },
      { id: 'verified', sectionId: 'b', skillName: 'Checked', path: 'AI', verified: true, lockedBaseline: false, verifiedAt: '2026-11-12T00:00:00Z', grade: 'ADVANCED' },
    ]));
    api.latestJobCheck.and.returnValue(of({
      id: 'check', status: 'CHECKED', checkedAt: '2026-11-12T00:00:00Z', manualOverride: false,
      sourceUrl: 'https://example.com/job', sourceDate: '2026-11-12', confidence: 1,
      lowestSalary: 'USD 42000', postingCount: 1,
    }));
    const fixture = TestBed.createComponent(CareerView); fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('[aria-label="Minimum possible salary"]')?.textContent).toContain('USD 42000');
    expect(page.querySelector('.loadout-tier.t3')?.textContent).toContain('Checked');
    expect(page.textContent).not.toContain('Unverified');
    expect(page.querySelectorAll('.loadout-tier')).toHaveSize(4);
    expect(page.querySelector('.loadout-tier.t3 .rv-sk.ok.t3')?.textContent).toContain('Checked');
    expect(page.querySelector('.loadout-tier.t4 .rv-sk.t4')).toBeNull();
    const chip = page.querySelector('.loadout-tier.t3 button.rv-sk') as HTMLButtonElement;
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    chip.click(); fixture.detectChanges();
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(page.querySelector('.loadout-tier.t3 .rv-detail')?.textContent).toContain('Investigate production threats.');
    expect(page.querySelectorAll('.loadout-tier .rv-detail')).toHaveSize(1);
    (page.querySelectorAll('.loadout-skills-head button')[1] as HTMLButtonElement).click(); fixture.detectChanges();
    expect(page.querySelector('[aria-label="Verified skill progression"]')?.textContent).toContain('AI ──► Checked');
  });

  it('does not use a different path description for a verified skill', () => {
    api.paths.and.returnValue(of([
      { id: 'p1', code: 'AI', displayName: 'AI' },
      { id: 'p2', code: 'SEC', displayName: 'Security' },
    ]));
    api.subjects.and.returnValue(of([{ id: 'other', pathId: 'p2', name: 'Other', fusion: null,
      difficulty: null, studyHours: null, pathPlacement: 'INSIDE',
      skills: [{ name: 'Checked', tier: 'ADVANCED', description: 'Wrong path description.' }] }]));
    api.verifiedSkills.and.returnValue(of([{ id: 'verified', sectionId: 'b', skillName: 'Checked',
      path: 'AI', verified: true, lockedBaseline: false, verifiedAt: null, grade: 'ADVANCED' }]));
    const fixture = TestBed.createComponent(CareerView); fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('.loadout-tier.t3 button.rv-sk') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(page.querySelector('.loadout-tier.t3 .rv-detail')?.textContent).toContain('Skill description not available from the curriculum API.');
    expect(page.textContent).not.toContain('Wrong path description.');
  });

  it('hides a suppressed encounter after the server confirms it', () => {
    api.dueEncounters.and.returnValue(of([{ id: 'e1', sectionId: 'id', skillName: 'Checked', dueAt: '2026-11-09T00:00:00Z', state: 'DUE' }]));
    api.changeEncounter.and.returnValue(of({ id: 'e1', sectionId: 'id', skillName: 'Checked', dueAt: '2026-11-09T00:00:00Z', state: 'BLOCKED' }));
    const fixture = TestBed.createComponent(EncounterView); fixture.detectChanges();
    api.dueEncounters.and.returnValue(of([]));
    (fixture.nativeElement.querySelector('li button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(api.changeEncounter).toHaveBeenCalledWith('e1', 'BLOCKED');
    expect(fixture.nativeElement.textContent).toContain('No encounters due');
  });
});