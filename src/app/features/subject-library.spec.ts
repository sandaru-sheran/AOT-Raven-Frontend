import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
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
    'subjectVerification', 'semiFinal', 'packs', 'attempts', 'proof', 'audio',
  ]);
  beforeEach(() => {
    api.paths.and.returnValue(of([path])); api.subjects.and.returnValue(of([subject]));
    api.sections.and.returnValue(of([section])); api.verifiedSkills.and.returnValue(of([]));
    api.subjectAttempts.and.returnValue(of([]));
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

  it('uses mock curriculum only for an entirely empty API response', () => {
    api.paths.and.returnValue(of([])); api.subjects.and.returnValue(of([]));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('2 subjects');
    (fixture.nativeElement.querySelector('.rv-hd.title') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/subjects/AI"]')).not.toBeNull();
  });

  it('renders populated mock cards when the AI API returns a path with no curriculum', async () => {
    api.paths.and.returnValue(of([{ id: 'live-ai', code: 'AI', displayName: 'AI' }]));
    api.subjects.and.returnValue(of([{ id: 'live-empty', pathId: 'live-ai', name: 'AI', fusion: null,
      difficulty: null, studyHours: null, pathPlacement: 'INSIDE' }]));
    api.sections.and.returnValue(of([]));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/subjects');
    expect(harness.routeNativeElement?.querySelectorAll('.rv-bars .rv-bar').length).toBeGreaterThan(1);
    (harness.routeNativeElement?.querySelector('app-learning-cards .rv-hd.title') as HTMLButtonElement).click(); harness.detectChanges();
    (Array.from(harness.routeNativeElement?.querySelectorAll('app-learning-cards .rv-block > .rv-hd') ?? [])
      .find(button => button.textContent?.includes('Skills')) as HTMLButtonElement).click(); harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('.rv-sk.t4')).not.toBeNull();
    await harness.navigateByUrl('/subjects/AI');
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.rv-card-grid app-subject-card')).not.toBeNull();
    expect(root.textContent).toContain('6 skills');
    expect(root.textContent).toContain('3 sections');
    (root.querySelector('app-subject-card .rv-hd.title') as HTMLButtonElement).click(); harness.detectChanges();
    (Array.from(root.querySelectorAll('app-subject-card .rv-block > .rv-hd'))
      .find(button => button.textContent?.includes('Skills')) as HTMLButtonElement).click(); harness.detectChanges();
    expect(root.querySelector('app-subject-card .rv-block > .rv-hd[aria-expanded="true"]')?.textContent).toContain('Skills');
    await harness.navigateByUrl('/subjects/AI/live-empty');
    expect(harness.routeNativeElement?.textContent).toContain('Supervised Learning');
    expect(harness.routeNativeElement?.querySelectorAll('app-section-cards .rv-card').length).toBe(3);
  });
});