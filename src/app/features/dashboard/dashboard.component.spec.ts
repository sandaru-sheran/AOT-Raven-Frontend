import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { PathResponse, SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { Dashboard } from './dashboard.component';

describe('Dashboard audit', () => {
  let api: jasmine.SpyObj<AotrApi>;
  const path: PathResponse = { id: 'p1', code: 'AI', displayName: 'AI' };
  const subject = (id: string): SubjectResponse => ({
    id, pathId: 'p1', name: id, fusion: null, difficulty: null, studyHours: null,
    pathPlacement: 'INSIDE', weight: 1, skills: [{ name: id, tier: 'BASIC' }],
  });
  const section = (subjectId: string, cleared: boolean): SectionResponse => ({
    id: `section-${subjectId}`, subjectId, sectionOrder: 1, sectionName: subjectId,
    skillKey: subjectId, skillName: subjectId, cleared, weight: 1, resourceUrls: [],
  });

  beforeEach(() => {
    api = jasmine.createSpyObj<AotrApi>('AotrApi', [
      'paths', 'subjects', 'sections', 'verifiedSkills', 'preferences', 'latestJobCheck',
      'generateCareerRoles', 'calculateSalary',
    ]);
    api.paths.and.returnValue(of([path]));
    api.subjects.and.returnValue(of([]));
    api.verifiedSkills.and.returnValue(of([]));
    api.preferences.and.returnValue(of({
      executionMode: 'EXTERNAL_CHATBOT_FREE', currency: 'USD',
      inputMode: 'MOUSE_ENABLED', speechRecognition: 'DISABLED',
    }));
    api.latestJobCheck.and.returnValue(of(null));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AotrApi, useValue: api }] });
  });

  function create() {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    return fixture;
  }

  it('does not present preview curriculum as authenticated data when APIs return empty lists', () => {
    api.paths.and.returnValue(of([]));
    const fixture = create();
    expect((fixture.nativeElement as HTMLElement).querySelector('.dashboard-path')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No learning paths available yet.');
    fixture.destroy();
  });

  it('clears stale overview data when retrying after an API failure', () => {
    const fixture = create();
    expect((fixture.nativeElement as HTMLElement).querySelector('.dashboard-path')).not.toBeNull();
    api.paths.and.returnValue(throwError(() => new Error('offline')));
    (fixture.componentInstance as unknown as { load: () => void }).load();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.dashboard-path')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')).not.toBeNull();
    fixture.destroy();
  });

  it('retains successful section progress when another section request fails', () => {
    api.subjects.and.returnValue(of([subject('one'), subject('two')]));
    api.sections.and.callFake(id => id === 'one' ? of([section(id, true)]) : throwError(() => new Error('offline')));
    const fixture = create();
    expect((fixture.nativeElement as HTMLElement).querySelector('.dashboard-path')?.textContent).toContain('—');
    expect((fixture.nativeElement as HTMLElement).querySelector('.dashboard-path')?.textContent).toContain('2 subjects');
    expect(api.sections).toHaveBeenCalledTimes(2);
    fixture.destroy();

    api.subjects.and.returnValue(of([subject('one')]));
    api.sections.and.returnValue(of([section('one', true)]));
    const complete = create();
    expect((complete.nativeElement as HTMLElement).querySelector('.dashboard-path')?.textContent).toContain('100%');
    complete.destroy();
  });

  it('keeps the currency selector interactive without salary or prompt actions', () => {
    const fixture = create();
    const card = (fixture.nativeElement as HTMLElement).querySelector('[aria-label="Minimum possible salary"]')!;
    const select = card.querySelector('select') as HTMLSelectElement;
    expect(select.value).toBe('USD');
    expect(card.querySelector('button')).toBeNull();
    select.value = 'EUR'; select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(select.value).toBe('EUR');
    expect(api.calculateSalary).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('displays roles without generation or clipboard actions', () => {
    const fixture = create();
    const card = (fixture.nativeElement as HTMLElement).querySelector('[aria-label="Eligible career roles"]')!;
    expect(card.textContent).toContain('No eligible roles available yet.');
    expect(card.querySelector('button')).toBeNull();
    expect(api.generateCareerRoles).not.toHaveBeenCalled();
    fixture.destroy();
  });
});