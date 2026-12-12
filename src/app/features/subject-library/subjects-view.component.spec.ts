import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { PathResponse, SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { SubjectsView } from './subjects-view.component';

describe('Subjects by path', () => {
  const path: PathResponse = { id: 'p1', code: 'AI', displayName: 'AI Path' };
  const otherPath: PathResponse = { id: 'p2', code: 'WEB', displayName: 'Web Path' };
  const first: SubjectResponse = { id: 'one', pathId: 'p1', name: 'Foundations', fusion: null,
    difficulty: null, studyHours: null, pathPlacement: 'INSIDE', orderIndex: 0,
    weight: 40, skills: [{ name: 'Statistics', tier: 'BASIC' }],
    verification: { quizPassed: false, bossFightPassed: false, audioPassed: false,
      cleared: false, loreUnlocked: false, unlocked: true } };
  const second: SubjectResponse = { ...first, id: 'two', name: 'Applications', orderIndex: 1 };
  const section: SectionResponse = { id: 's1', subjectId: 'one', sectionOrder: 1,
    skillKey: 'statistics', skillName: 'Statistics', sectionName: 'Real lesson', cleared: false, weight: 100 };
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let api: jasmine.SpyObj<AotrApi>;

  beforeEach(() => {
    params = new BehaviorSubject(convertToParamMap({ pathCode: 'AI' }));
    api = jasmine.createSpyObj<AotrApi>('AotrApi', ['paths', 'subjects', 'sections']);
    api.paths.and.returnValue(of([path, otherPath]));
    api.subjects.and.returnValue(of([first]));
    api.sections.and.returnValue(of([section]));
    TestBed.configureTestingModule({ providers: [provideRouter([]),
      { provide: ActivatedRoute, useValue: { paramMap: params.asObservable() } },
      { provide: AotrApi, useValue: api }] });
  });

  it('shows only server subjects and sections for the selected path', () => {
    api.subjects.and.returnValue(of([second, { ...first, id: 'outside', pathPlacement: 'OUTSIDE' },
      { ...first, id: 'foreign', pathId: 'p2' }, first]));
    api.sections.withArgs('two').and.returnValue(of([]));
    const fixture = TestBed.createComponent(SubjectsView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const cards = root.querySelectorAll('app-subject-card');
    expect(cards.length).toBe(2);
    expect(api.sections.calls.allArgs()).toEqual([['one'], ['two']]);
    (cards[0].querySelector('.rv-hd.title') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(cards[0].textContent).toContain('Foundations');
    expect(cards[0].textContent).toContain('1 sections');
    (Array.from(cards[0].querySelectorAll('.rv-block > .rv-hd')) as HTMLButtonElement[])
      .find(button => button.textContent?.includes('Sections'))!.click(); fixture.detectChanges();
    expect(cards[0].textContent).toContain('Real lesson');
    expect(cards[0].textContent).not.toContain('Demo approved');
    expect(cards[0].querySelector('.rv-foot a')?.getAttribute('href')).toBe('/subjects/AI/one');
    (cards[1].querySelector('.rv-hd.title') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(cards[1].querySelector('.rv-foot a')).toBeNull();
  });

  it('does not fabricate preview subjects for an empty AI path', () => {
    api.subjects.and.returnValue(of([]));
    const fixture = TestBed.createComponent(SubjectsView); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No subjects available yet.');
    expect(fixture.nativeElement.querySelectorAll('app-subject-card').length).toBe(0);
    expect(api.sections).not.toHaveBeenCalled();
  });

  it('shows path not found without making section requests', () => {
    params.next(convertToParamMap({ pathCode: 'MISSING' }));
    const fixture = TestBed.createComponent(SubjectsView); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Path not found.');
    expect(fixture.nativeElement.textContent).not.toContain('No subjects available yet.');
    expect(api.sections).not.toHaveBeenCalled();
  });

  it('retains successful sections and reports individual failures after loading finishes', () => {
    const pending = new Subject<SectionResponse[]>();
    api.subjects.and.returnValue(of([first, second]));
    api.sections.withArgs('one').and.returnValue(pending);
    api.sections.withArgs('two').and.returnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(SubjectsView); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading subjects...');
    expect(fixture.nativeElement.textContent).toContain('Failed to load sections for Applications');
    pending.next([section]); pending.complete(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Loading subjects...');
    const card = fixture.nativeElement.querySelector('app-subject-card') as HTMLElement;
    (card.querySelector('.rv-hd.title') as HTMLButtonElement).click(); fixture.detectChanges();
    (Array.from(card.querySelectorAll('.rv-block > .rv-hd')) as HTMLButtonElement[])
      .find(button => button.textContent?.includes('Sections'))!.click(); fixture.detectChanges();
    expect(card.textContent).toContain('Real lesson');
  });

  it('reloads on parameter changes and cancels outstanding requests', () => {
    const pending = new Subject<SectionResponse[]>();
    api.sections.and.returnValue(pending);
    const fixture = TestBed.createComponent(SubjectsView); fixture.detectChanges();
    expect(pending.observed).toBeTrue();
    params.next(convertToParamMap({ pathCode: 'WEB' })); fixture.detectChanges();
    expect(pending.observed).toBeFalse();
    expect(fixture.nativeElement.textContent).toContain('Web Path subjects');
    expect(fixture.nativeElement.textContent).toContain('No subjects available yet.');
    fixture.destroy();
  });

  it('cancels outstanding path and section reads on destruction', () => {
    const pendingPaths = new Subject<PathResponse[]>();
    api.paths.and.returnValue(pendingPaths);
    const fixture = TestBed.createComponent(SubjectsView); fixture.detectChanges();
    expect(pendingPaths.observed).toBeTrue();
    fixture.destroy();
    expect(pendingPaths.observed).toBeFalse();

    api.paths.and.returnValue(of([path]));
    const pendingSections = new Subject<SectionResponse[]>();
    api.sections.and.returnValue(pendingSections);
    const secondFixture = TestBed.createComponent(SubjectsView); secondFixture.detectChanges();
    expect(pendingSections.observed).toBeTrue();
    secondFixture.destroy();
    expect(pendingSections.observed).toBeFalse();
  });
});