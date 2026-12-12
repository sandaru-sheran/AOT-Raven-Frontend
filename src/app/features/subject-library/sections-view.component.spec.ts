import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { PathResponse, SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { SectionsView } from './sections-view.component';

describe('Sections by subject', () => {
  const path: PathResponse = { id: 'p1', code: 'AI', displayName: 'AI Path' };
  const otherPath: PathResponse = { id: 'p2', code: 'WEB', displayName: 'Web Path' };
  const subject: SubjectResponse = { id: 'one', pathId: 'p1', name: 'Foundations', fusion: null,
    difficulty: null, studyHours: null, pathPlacement: 'INSIDE' };
  const otherSubject: SubjectResponse = { ...subject, id: 'two', pathId: 'p2', name: 'Web Basics' };
  const section: SectionResponse = { id: 's1', subjectId: 'one', sectionOrder: 1,
    skillKey: 'statistics', skillName: 'Statistics', sectionName: 'Real lesson', cleared: false };
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let api: jasmine.SpyObj<AotrApi>;

  beforeEach(() => {
    params = new BehaviorSubject(convertToParamMap({ pathCode: 'AI', subjectId: 'one' }));
    api = jasmine.createSpyObj<AotrApi>('AotrApi', ['paths', 'subjects', 'sections',
      'subjectAttempts', 'subjectAudio', 'subjectVerification', 'semiFinal']);
    api.paths.and.returnValue(of([path, otherPath]));
    api.subjects.and.returnValue(of([subject, otherSubject]));
    api.sections.and.returnValue(of([section]));
    api.subjectAttempts.and.returnValue(of([]));
    api.subjectAudio.and.returnValue(of({ subjectId: 'one', passed: false, resultLine: null }));
    api.subjectVerification.and.returnValue(of(subject));
    api.semiFinal.and.returnValue(of({ id: 'operation', subjectId: 'one', status: 'ACTIVE',
      score: null, resultLine: null, remediationPhase: null, remediation: null,
      evidence: [], createdAt: '', evaluatedAt: null }));
    TestBed.configureTestingModule({ providers: [provideRouter([]),
      { provide: ActivatedRoute, useValue: { paramMap: params.asObservable() } },
      { provide: AotrApi, useValue: api }] });
  });

  it('shows only ordered server sections belonging to the selected subject', () => {
    const later = { ...section, id: 's2', sectionOrder: 2, sectionName: 'Later lesson' };
    api.sections.and.returnValue(of([later, { ...section, id: 'foreign', subjectId: 'two' }, section]));
    const fixture = TestBed.createComponent(SectionsView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Foundations sections');
    expect(root.querySelector('.rv-back')?.getAttribute('href')).toBe('/subjects/AI');
    const cards = root.querySelectorAll('app-section-cards .rv-card');
    expect(cards.length).toBe(2);
    expect(cards[0].textContent).toContain('Real lesson');
    expect(cards[1].textContent).toContain('Later lesson');
    expect(root.textContent).not.toContain('No sections available yet.');
    expect(api.sections.calls.allArgs()).toEqual([['one']]);
  });

  it('does not fabricate subjects or sections when the API returns no curriculum', () => {
    api.paths.and.returnValue(of([]));
    api.subjects.and.returnValue(of([]));
    const fixture = TestBed.createComponent(SectionsView); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Subject not found.');
    expect(fixture.nativeElement.querySelector('app-section-cards')).toBeNull();
    expect(api.sections).not.toHaveBeenCalled();
  });

  it('rejects mismatched paths, unknown subjects, and outside subjects without reading sections', () => {
    params.next(convertToParamMap({ pathCode: 'WEB', subjectId: 'one' }));
    const fixture = TestBed.createComponent(SectionsView); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Subject not found.');
    params.next(convertToParamMap({ pathCode: 'AI', subjectId: 'missing' })); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Subject not found.');
    api.subjects.and.returnValue(of([{ ...subject, pathPlacement: 'OUTSIDE' }]));
    params.next(convertToParamMap({ pathCode: 'AI', subjectId: 'one' })); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Subject not found.');
    expect(api.sections).not.toHaveBeenCalled();
  });

  it('waits for the section response and displays the empty state without sample lessons', () => {
    const pending = new Subject<SectionResponse[]>();
    api.sections.and.returnValue(pending);
    const fixture = TestBed.createComponent(SectionsView); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading sections...');
    expect(fixture.nativeElement.querySelector('app-section-cards')).toBeNull();
    pending.next([]); pending.complete(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No sections available yet.');
    expect(fixture.nativeElement.textContent).not.toContain('Loading sections...');
    expect(fixture.nativeElement.querySelectorAll('app-section-cards .rv-card').length).toBe(0);
  });

  it('reports section errors without presenting an empty or fabricated curriculum', () => {
    api.sections.and.returnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(SectionsView); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('The request could not be completed.');
    expect(fixture.nativeElement.querySelector('app-section-cards')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('No sections available yet.');
  });

  it('reloads both route parameters, resets stale state, and cancels outstanding section reads', () => {
    const pending = new Subject<SectionResponse[]>();
    api.sections.withArgs('one').and.returnValue(pending);
    api.sections.withArgs('two').and.returnValue(of([{ ...section, id: 'web-section', subjectId: 'two',
      sectionName: 'Web lesson' }]));
    const fixture = TestBed.createComponent(SectionsView); fixture.detectChanges();
    expect(pending.observed).toBeTrue();
    params.next(convertToParamMap({ pathCode: 'WEB', subjectId: 'two' })); fixture.detectChanges();
    expect(pending.observed).toBeFalse();
    expect(fixture.nativeElement.textContent).toContain('Web Basics sections');
    expect(fixture.nativeElement.textContent).toContain('Web lesson');
    expect(fixture.nativeElement.textContent).not.toContain('Real lesson');
    expect(fixture.nativeElement.querySelector('.rv-back')?.getAttribute('href')).toBe('/subjects/WEB');
    params.next(convertToParamMap({ pathCode: 'AI', subjectId: 'two' })); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Subject not found.');
    expect(fixture.nativeElement.textContent).not.toContain('Web lesson');
  });

  it('cancels outstanding curriculum and section reads when destroyed', () => {
    const pendingPaths = new Subject<PathResponse[]>();
    api.paths.and.returnValue(pendingPaths);
    const fixture = TestBed.createComponent(SectionsView); fixture.detectChanges();
    expect(pendingPaths.observed).toBeTrue();
    fixture.destroy();
    expect(pendingPaths.observed).toBeFalse();

    api.paths.and.returnValue(of([path, otherPath]));
    const pendingSections = new Subject<SectionResponse[]>();
    api.sections.and.returnValue(pendingSections);
    const secondFixture = TestBed.createComponent(SectionsView); secondFixture.detectChanges();
    expect(pendingSections.observed).toBeTrue();
    secondFixture.destroy();
    expect(pendingSections.observed).toBeFalse();
  });
});