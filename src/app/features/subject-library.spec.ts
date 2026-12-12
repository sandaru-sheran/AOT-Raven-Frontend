import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError, Subject } from 'rxjs';
import { AotrApi } from '../core/api/aotr-api';
import { ApiFailure } from '../core/api/api-error';
import { routes } from '../core/routing/app.routes';
import { Session } from '../core/auth/session';
import { PathResponse, SectionResponse, SubjectResponse } from '../shared/models/api.models';
import { SubjectLibraryView } from './subject-library/subject-library.component';

describe('Path Library navigation', () => {
  const path: PathResponse = { id: 'p1', code: 'AI', displayName: 'AI Path', description: 'Learn AI' };
  const subject: SubjectResponse = { id: 'one', pathId: 'p1', name: 'Machine Learning',
    fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE',
    description: 'How models learn', weight: 30, skills: [{ name: 'Statistics', tier: 'BASIC' }] };
  const section: SectionResponse = { id: 's1', subjectId: 'one', sectionOrder: 1,
    skillKey: 'statistics', skillName: 'Statistics', sectionName: 'Supervised Learning',
    description: 'Learn with labeled examples', cleared: false, weight: 100,
    resourceUrls: ['https://www.youtube.com/watch?v=ukzFI9rgwfU'] };
  const api = jasmine.createSpyObj<AotrApi>('AotrApi', [
    'paths', 'subjects', 'sections', 'verifiedSkills', 'subjectAttempts', 'subjectAudio',
    'subjectVerification', 'semiFinal', 'packs', 'attempts', 'proof', 'audio', 'preferences', 'dueEncounters',
  ]);
  beforeEach(() => {
    api.paths.and.returnValue(of([path])); api.subjects.and.returnValue(of([subject]));
    api.sections.and.returnValue(of([section])); api.verifiedSkills.and.returnValue(of([]));
    api.subjectAttempts.and.returnValue(of([]));
    api.preferences.and.returnValue(of({ executionMode: 'DIRECT_API', currency: 'USD', inputMode: 'MOUSE_ENABLED', speechRecognition: 'DISABLED', aiProviderType: 'ANTHROPIC', aiBaseUrl: '', aiKeyConfigured: false, encounterPreference: 'ACTIVE' }));
    api.dueEncounters.and.returnValue(of([]));
    api.subjectAudio.and.returnValue(of({ subjectId: 'one', passed: false, resultLine: null }));
    api.subjectVerification.and.returnValue(of(subject));
    api.semiFinal.and.returnValue(of({ id: 'op', subjectId: 'one', status: 'ACTIVE', score: null, resultLine: null,
      remediationPhase: null, remediation: null, evidence: [], createdAt: '', evaluatedAt: null }));
    api.packs.and.returnValue(of([])); api.attempts.and.returnValue(of([]));
    api.proof.and.returnValue(throwError(() => new ApiFailure('missing', 'Not found', 404, null, null)));
    api.audio.and.returnValue(throwError(() => new ApiFailure('missing', 'Not found', 404, null, null)));
    TestBed.configureTestingModule({ providers: [provideRouter(routes),
      { provide: Session, useValue: { signedIn: () => true } }, { provide: AotrApi, useValue: api }] });
  });

  it('shows path cards with routed View Subjects links', () => {
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toBe('Path Library');
    expect(root.querySelector('app-learning-cards .rv-foot a')).toBeNull();
    (root.querySelector('app-learning-cards .rv-hd.title') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(root.querySelector('app-learning-cards .rv-foot a')?.textContent).toContain('View Subjects');
    expect(root.querySelector('app-learning-cards .rv-foot a')?.getAttribute('href')).toBe('/subjects/AI');
    expect(root.querySelector('.rv-card-grid')).toBeNull();
    expect(root.querySelector('.rv-path-list')).not.toBeNull();
    expect(root.querySelector('app-mock-verification')).toBeNull();
    expect(root.querySelector('select[name="pathPlacement"]')).toBeNull();
  });

  it('routes from Path Library through a subject grid to sections, preserving backend sections', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/subjects');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Path Library');
    await harness.navigateByUrl('/subjects/AI');
    expect(TestBed.inject(Router).url).toBe('/subjects/AI');
    expect(harness.routeNativeElement?.querySelector('.rv-card-grid app-subject-card')).not.toBeNull();
    (harness.routeNativeElement?.querySelector('app-subject-card .rv-hd.title') as HTMLButtonElement).click();
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('app-subject-card .rv-foot a')?.getAttribute('href')).toBe('/subjects/AI/one');
    expect(harness.routeNativeElement?.querySelector('app-subject-card .rv-foot a')?.textContent).toContain('View Sections');
    await harness.navigateByUrl('/subjects/AI/one');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Machine Learning sections');
    expect(harness.routeNativeElement?.textContent).toContain('Supervised Learning');
    expect(harness.routeNativeElement?.querySelector('app-section-cards .rv-card')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('app-subject-card')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('.rv-progress')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('app-section-cards .rv-card')?.textContent).toContain('Not verified');
    expect(harness.routeNativeElement?.querySelector('app-section-cards .rv-player-stage')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('iframe, embed')).toBeNull();
  });

  it('shows no mock data when API returns empty paths and subjects', () => {
    api.paths.and.returnValue(of([])); api.subjects.and.returnValue(of([]));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No learning paths available yet');
    expect(fixture.nativeElement.textContent).not.toContain('2 subjects');
    expect(fixture.nativeElement.textContent).not.toContain('Supervised Learning');
  });

  it('preserves sections from successful subjects when one subject section loading fails', () => {
    const subject1: SubjectResponse = { id: 's1', pathId: 'p1', name: 'Subject One',
      fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE',
      description: 'First subject', weight: 10, skills: [] };
    const subject2: SubjectResponse = { id: 's2', pathId: 'p1', name: 'Subject Two',
      fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE',
      description: 'Second subject', weight: 20, skills: [] };
    const section1: SectionResponse = { id: 'sec1', subjectId: 's1', sectionOrder: 1,
      skillKey: 'skill1', skillName: 'Skill One', sectionName: 'Section One',
      description: 'Desc', cleared: false, weight: 100, resourceUrls: [] };
    api.paths.and.returnValue(of([path]));
    api.subjects.and.returnValue(of([subject1, subject2]));
    api.sections.withArgs('s1').and.returnValue(of([section1]));
    api.sections.withArgs('s2').and.returnValue(throwError(() => new Error('Network error')));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    // Expand the path card and subjects panel to see section data
    (fixture.nativeElement.querySelector('app-learning-cards .rv-hd.title') as HTMLButtonElement).click();
    fixture.detectChanges();
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('app-learning-cards .rv-block > .rv-hd')) as HTMLElement[];
    (buttons.find(btn => btn.textContent?.includes('Subjects')) as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Subject One');
    expect(fixture.nativeElement.textContent).toContain('Failed to load sections for Subject Two');
  });

  it('keeps loading indicator visible while sections are being loaded', () => {
    const sectionsSubject = new Subject<SectionResponse[]>();
    api.sections.and.returnValue(sectionsSubject);
    const fixture = TestBed.createComponent(SubjectLibraryView);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading paths');
    sectionsSubject.next([section]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Loading paths');
  });

  it('cancels pending section requests when the view is destroyed', () => {
    const sectionsSubject = new Subject<SectionResponse[]>();
    api.sections.and.returnValue(sectionsSubject);
    const fixture = TestBed.createComponent(SubjectLibraryView);
    fixture.detectChanges();
    expect(sectionsSubject.observed).toBeTrue();
    fixture.destroy();
    expect(sectionsSubject.observed).toBeFalse();
  });

  it('displays real data without mock merging', () => {
    api.paths.and.returnValue(of([path]));
    api.subjects.and.returnValue(of([subject]));
    api.sections.and.returnValue(of([section]));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('AI Path');
    // Expand the path card and subjects panel to see subject names
    (fixture.nativeElement.querySelector('app-learning-cards .rv-hd.title') as HTMLButtonElement).click();
    fixture.detectChanges();
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('app-learning-cards .rv-block > .rv-hd')) as HTMLElement[];
    (buttons.find(btn => btn.textContent?.includes('Subjects')) as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Machine Learning');
  });

  it('renders outside subjects with correct router links', () => {
    const outsideSubject: SubjectResponse = { id: 'out1', pathId: 'p1', name: 'Standalone Subject',
      fusion: null, difficulty: null, studyHours: null, pathPlacement: 'OUTSIDE',
      description: 'Outside path', weight: 5, skills: [] };
    api.paths.and.returnValue(of([path]));
    api.subjects.and.returnValue(of([subject, outsideSubject]));
    api.sections.and.returnValue(of([section]));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Other subjects');
    expect(fixture.nativeElement.textContent).toContain('Standalone Subject');
    const links = fixture.nativeElement.querySelectorAll('a.rv-back');
    expect(links.length).toBeGreaterThan(0);
    expect(links[0].getAttribute('href')).toBe('/subjects/AI/out1');
  });
});