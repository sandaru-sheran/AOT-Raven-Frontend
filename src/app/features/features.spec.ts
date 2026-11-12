import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AotrApi } from '../core/api/aotr-api';
import { ApiFailure } from '../core/api/api-error';
import { Dashboard } from './dashboard/dashboard.component';
import { SubjectLibraryView } from './subject-library/subject-library.component';
import { SectionView } from './section/section.component';
import { CareerView } from './career/career.component';
import { EncounterView } from './encounters/encounters.component';

describe('Terminal feature views', () => {
  const api = jasmine.createSpyObj<AotrApi>('AotrApi', [
    'paths', 'subjects', 'sections', 'verifiedSkills', 'dueEncounters', 'certificates',
    'createSection', 'createSubject', 'updateSubject', 'importPack', 'generateAttempt', 'changeEncounter', 'audio',
    'packs', 'attempts', 'proof', 'reflection', 'semiFinal', 'syncStatuses',
    'subjectAttempts', 'subjectAudio', 'subjectVerification',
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
    api.dueEncounters.and.returnValue(of([]));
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
    expect(fixture.nativeElement.textContent).toContain('UNVERIFIED BASELINE (Level 1 — Locked)');
    expect(fixture.nativeElement.textContent).toContain('1 verified skills');
    expect(fixture.nativeElement.textContent).not.toContain('Baseline ·');
  });

  it('filters owned subjects by Path independent of request ordering', () => {
    api.subjects.and.returnValue(of([
      { id: 'one', pathId: 'p1', name: 'Owned', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'OUTSIDE', description: '', weight: 1, skills: [], quizPrompt: '', bossFightPrompt: '', lore: '', relatedCertificates: [], orderIndex: 0 },
      { id: 'two', pathId: 'p2', name: 'Other', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE', description: '', weight: 1, skills: [], quizPrompt: '', bossFightPrompt: '', lore: '', relatedCertificates: [], orderIndex: 0 },
    ]));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    (fixture.nativeElement.querySelector('section:nth-of-type(2) button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Owned');
    expect(fixture.nativeElement.textContent).toContain('Difficulty unset');
    expect(fixture.nativeElement.textContent).not.toContain('Save placement');
    expect(fixture.nativeElement.textContent).not.toContain('Other');
  });

  it('keeps placement metadata read-only in the student Library', () => {
    api.subjects.and.returnValue(of([{ id: 'id', pathId: 'p1', name: 'Owned', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE', description: '', weight: 1, skills: [], quizPrompt: '', bossFightPrompt: '', lore: '', relatedCertificates: [], orderIndex: 0 }]));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    (fixture.nativeElement.querySelector('section:nth-of-type(3) li button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Placement metadata: Inside Path');
    expect(fixture.nativeElement.querySelector('select[name="pathPlacement"]')).toBeNull();
    expect(api.updateSubject).not.toHaveBeenCalled();
  });

  it('does not expose edit controls for cleared Sections', () => {
    api.sections.and.returnValue(of([{ id: 's1', subjectId: 'id', sectionOrder: 100, skillKey: 'locked', skillName: 'Locked', cleared: true, sectionName: 'Locked', resourceUrls: [], optionalSkill: null, orderIndex: 0 }]));
    api.subjects.and.returnValue(of([{ id: 'id', pathId: 'p1', name: 'Owned', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE', description: '', weight: 1, skills: [], quizPrompt: '', bossFightPrompt: '', lore: '', relatedCertificates: [], orderIndex: 0 }]));
    const fixture = TestBed.createComponent(SubjectLibraryView); fixture.detectChanges();
    (fixture.nativeElement.querySelector('section:nth-of-type(3) li button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('100 / Locked');
    expect(fixture.nativeElement.querySelectorAll('li button').length).toBe(0);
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