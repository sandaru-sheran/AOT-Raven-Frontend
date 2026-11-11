import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { AotrApi } from '../core/api/aotr-api';
import { PathResponse, SectionResponse, SubjectResponse } from '../shared/models/api.models';
import { SubjectLibraryView } from './subject-library/subject-library.component';

describe('Subject Library drill-down', () => {
  const path: PathResponse = { id: 'p1', code: 'AI', displayName: 'AI Path', description: 'Learn AI', relatedCertificates: [] };
  const subject = (id: string, pathId = 'p1'): SubjectResponse => ({
    id, pathId, name: `Subject ${id}`, fusion: null, difficulty: null, studyHours: null,
    pathPlacement: 'INSIDE', description: '', weight: 1, skills: [], quizPrompt: '',
    bossFightPrompt: '', lore: '', relatedCertificates: [], orderIndex: 0,
  });
  const section = (id: string): SectionResponse => ({
    id, subjectId: id, sectionOrder: 1, skillKey: id, skillName: `Skill ${id}`,
    cleared: false, sectionName: id, resourceUrls: [], optionalSkill: null, orderIndex: 0,
  });
  const api = jasmine.createSpyObj<AotrApi>('AotrApi', ['paths', 'subjects', 'sections', 'semiFinal', 'updateSubject']);

  beforeEach(() => {
    api.paths.and.returnValue(of([path]));
    api.subjects.and.returnValue(of([subject('one'), subject('two'), subject('other', 'p2')]));
    api.sections.and.returnValue(of([]));
    api.semiFinal.and.returnValue(of({ id: 'op', subjectId: 'one', status: 'ACTIVE', score: null, resultLine: null, remediationPhase: null, remediation: null, evidence: [], createdAt: '', evaluatedAt: null }));
    api.paths.calls.reset(); api.subjects.calls.reset(); api.sections.calls.reset();
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AotrApi, useValue: api }] });
  });

  it('drills from Path to Subject and back without changing the URL', () => {
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    const router = TestBed.inject(Router);
    const url = router.url;
    (fixture.nativeElement.querySelector('section:nth-of-type(2) button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toBe('AI Path');
    expect(fixture.nativeElement.textContent).not.toContain('Subject other');
    (fixture.nativeElement.querySelector('li button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toBe('Subject one');
    expect(api.sections).toHaveBeenCalledWith('one');
    (fixture.nativeElement.querySelector('section button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toBe('AI Path');
    (fixture.nativeElement.querySelector('section button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toBe('Subject library');
    expect(router.url).toBe(url);
    expect(api.paths).toHaveBeenCalledTimes(1);
    expect(api.subjects).toHaveBeenCalledTimes(1);
  });

  it('opens a standalone subject and loads only its Sections', () => {
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('section:nth-of-type(3) li button') as NodeListOf<HTMLButtonElement>;
    buttons[2].click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toBe('Subject other');
    expect(api.sections).toHaveBeenCalledWith('other');
    expect(fixture.nativeElement.querySelector('section button')?.textContent).toContain('Back to Library');
  });

  it('discards stale Section responses when selecting another Subject', () => {
    const first = new Subject<SectionResponse[]>();
    const second = new Subject<SectionResponse[]>();
    api.sections.and.callFake(id => id === 'one' ? first : second);
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    (fixture.nativeElement.querySelector('section:nth-of-type(3) li button') as HTMLButtonElement).click(); fixture.detectChanges();
    (fixture.nativeElement.querySelector('section button') as HTMLButtonElement).click(); fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('li button') as NodeListOf<HTMLButtonElement>;
    buttons[1].click(); fixture.detectChanges();
    first.next([section('stale')]); first.complete();
    second.next([section('fresh')]); second.complete(); fixture.detectChanges();
    expect(first.observers.length).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('Skill fresh');
    expect(fixture.nativeElement.textContent).not.toContain('Skill stale');
    expect(api.sections).toHaveBeenCalledTimes(2);
  });

  it('keeps Builder/admin placement controls out of the student Library', () => {
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    (fixture.nativeElement.querySelector('section:nth-of-type(3) li button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Placement metadata: Inside Path');
    expect(fixture.nativeElement.querySelector('select[name="pathPlacement"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Save placement');
    expect(api.updateSubject).not.toHaveBeenCalled();
    expect(api.sections).toHaveBeenCalledTimes(1);
  });
});