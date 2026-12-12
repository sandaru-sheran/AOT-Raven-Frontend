import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { ApiFailure } from '../../core/api/api-error';
import { EncounterLockdownService } from '../../core/encounter/encounter-lockdown.service';
import { EncounterResponse, EncounterSubmitResponse } from '../../shared/models/api.models';
import { AmbushLockdown } from './ambush-lockdown.component';

describe('AmbushLockdown', () => {
  const encounter: EncounterResponse = {
    id: 'enc-1', sectionId: 'sec-1', skillName: 'Reasoning', dueAt: '2026-11-13T00:00:00Z', state: 'IN_PROGRESS',
    attemptsLeft: 2, deadlineAt: new Date(Date.now() + 60000).toISOString(),
  };
  let api: jasmine.SpyObj<AotrApi>;
  let lockdown: { active: ReturnType<typeof signal<EncounterResponse | null>>; refresh: jasmine.Spy; clear: jasmine.Spy };

  beforeEach(() => {
    api = jasmine.createSpyObj<AotrApi>('AotrApi', ['exportPrompt', 'submitEncounter']);
    lockdown = { active: signal<EncounterResponse | null>(encounter), refresh: jasmine.createSpy('refresh').and.returnValue(of(true)), clear: jasmine.createSpy('clear') };
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), { provide: AotrApi, useValue: api }, { provide: EncounterLockdownService, useValue: lockdown },
    ] });
  });

  function create() {
    const fixture = TestBed.createComponent(AmbushLockdown);
    fixture.detectChanges();
    return fixture;
  }

  it('shows server-provided attempts and remaining time, not a fresh local allocation', () => {
    const fixture = create();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('2 ATTEMPTS LEFT');
    expect((fixture.nativeElement as HTMLElement).querySelector('.timer')?.textContent).toMatch(/0[01]:[0-9]{2}/);
    fixture.destroy();
  });

  it('does not clear an active encounter even if the server reports no attempts left', () => {
    const fixture = create();
    const result: EncounterSubmitResponse = { ...encounter, state: 'IN_PROGRESS', result: 'REJECTED', attemptsLeft: 0 };
    api.submitEncounter.and.returnValue(of(result));
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = '  full transcript  ';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (fixture.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(api.submitEncounter).toHaveBeenCalledWith('enc-1', 'full transcript');
    expect(lockdown.clear).not.toHaveBeenCalled();
    expect(textarea.value).toContain('full transcript');
    expect((fixture.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement).disabled).toBeTrue();
    fixture.destroy();
  });

  it('prevents duplicate submissions and retains input on API error', () => {
    const fixture = create();
    const pending = new Subject<EncounterSubmitResponse>();
    api.submitEncounter.and.returnValue(pending);
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = 'my history';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const submit = fixture.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement;
    submit.click(); fixture.detectChanges();
    expect(submit.disabled).toBeTrue();
    pending.error(new ApiFailure('network', 'The API could not be reached.', 0, null, null));
    fixture.detectChanges();
    expect(submit.disabled).toBeFalse();
    expect(textarea.value).toBe('my history');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('The API could not be reached.');
    fixture.destroy();
  });

  it('redirects when no encounter is due and reports refresh failures without claiming an unlock', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    lockdown.refresh.and.returnValue(of(false));
    const empty = create();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard');
    empty.destroy();

    lockdown.active.set(null);
    lockdown.refresh.and.returnValue(throwError(() => new ApiFailure('network', 'The API could not be reached.', 0, null, null)));
    const failed = create();
    expect((failed.nativeElement as HTMLElement).textContent).toContain('Live telemetry unavailable.');
    expect((failed.nativeElement as HTMLElement).textContent).toContain('The API could not be reached.');
    expect(lockdown.clear).not.toHaveBeenCalled();
    failed.destroy();
  });
});