import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { EncounterResponse } from '../../shared/models/api.models';
import { EncounterView } from './encounters.component';

describe('Encounters audit', () => {
  let api: jasmine.SpyObj<AotrApi>;
  const due: EncounterResponse = {
    id: 'enc-1', sectionId: 'section-1', skillName: 'Reasoning',
    dueAt: '2026-11-13T00:00:00Z', state: 'DUE',
  };

  beforeEach(() => {
    api = jasmine.createSpyObj<AotrApi>('AotrApi', ['dueEncounters', 'changeEncounter']);
    api.dueEncounters.and.returnValue(of([due]));
    api.changeEncounter.and.returnValue(of({ ...due, state: 'BLOCKED' }));
    TestBed.configureTestingModule({ providers: [{ provide: AotrApi, useValue: api }] });
  });

  function create() {
    const fixture = TestBed.createComponent(EncounterView);
    fixture.detectChanges();
    return fixture;
  }

  it('shows the server list and refreshes only after a confirmed suppression', () => {
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Reasoning');
    api.dueEncounters.and.returnValue(of([]));
    (page.querySelector('li button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(api.changeEncounter).toHaveBeenCalledWith('enc-1', 'BLOCKED');
    expect(page.textContent).toContain('No encounters due.');
    expect(api.dueEncounters).toHaveBeenCalledTimes(2);
    fixture.destroy();
  });

  it('does not allow a second action or retry while a change is pending', () => {
    const pending = new Subject<EncounterResponse>();
    api.dueEncounters.and.returnValues(of([due]), of([]));
    api.changeEncounter.and.returnValue(pending);
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    (page.querySelectorAll('li button')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect((page.querySelector('li button') as HTMLButtonElement).disabled).toBeTrue();
    (fixture.componentInstance as unknown as { change: (id: string, state: 'BLOCKED') => void }).change('enc-1', 'BLOCKED');
    (fixture.componentInstance as unknown as { load: () => void }).load();
    expect(api.changeEncounter).toHaveBeenCalledTimes(1);
    expect(api.dueEncounters).toHaveBeenCalledTimes(1);
    pending.next({ ...due, state: 'SNOOZED' });
    pending.complete();
    fixture.detectChanges();
    expect(page.textContent).toContain('No encounters due.');
    expect(api.dueEncounters).toHaveBeenCalledTimes(2);
    fixture.destroy();
  });

  it('keeps an encounter on mutation failure or an unconfirmed response', () => {
    api.changeEncounter.and.returnValue(throwError(() => new Error('offline')));
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('li button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('The request could not be completed.');
    expect(page.textContent).toContain('Reasoning');

    api.changeEncounter.and.returnValue(of({ ...due, state: 'DUE' }));
    (page.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    (page.querySelector('li button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('not confirmed');
    expect(page.textContent).toContain('Reasoning');
    fixture.destroy();
  });

  it('does not treat an empty mutation response as confirmation', () => {
    api.changeEncounter.and.returnValue(of() as ReturnType<AotrApi['changeEncounter']>);
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    (page.querySelector('li button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('not confirmed');
    expect(page.textContent).toContain('Reasoning');
    expect(api.dueEncounters).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it('rejects malformed reads and clears stale rows on retry or read failure', () => {
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    api.dueEncounters.and.returnValue(of(null as unknown as EncounterResponse[]));
    (fixture.componentInstance as unknown as { load: () => void }).load();
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Invalid due encounters response.');
    expect(page.textContent).not.toContain('Reasoning');
    expect(page.textContent).not.toContain('No encounters due.');
    api.dueEncounters.and.returnValue(throwError(() => new Error('offline')));
    (page.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('The request could not be completed.');
    fixture.destroy();
  });

  it('disables suppression of an in-progress encounter', () => {
    api.dueEncounters.and.returnValue(of([{ ...due, state: 'IN_PROGRESS' }]));
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    expect((page.querySelector('li button') as HTMLButtonElement).disabled).toBeTrue();
    (fixture.componentInstance as unknown as { change: (id: string, state: 'BLOCKED') => void }).change('enc-1', 'BLOCKED');
    expect(api.changeEncounter).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('cancels pending reads on retry and pending changes on destruction', () => {
    const pendingRead = new Subject<EncounterResponse[]>();
    api.dueEncounters.and.returnValue(pendingRead);
    const fixture = create();
    expect(pendingRead.observed).toBeTrue();
    api.dueEncounters.and.returnValue(of([due]));
    (fixture.componentInstance as unknown as { load: () => void }).load();
    fixture.detectChanges();
    expect(pendingRead.observed).toBeFalse();
    const pendingChange = new Subject<EncounterResponse>();
    api.changeEncounter.and.returnValue(pendingChange);
    ((fixture.nativeElement as HTMLElement).querySelector('li button') as HTMLButtonElement).click();
    expect(pendingChange.observed).toBeTrue();
    fixture.destroy();
    expect(pendingChange.observed).toBeFalse();
  });
});