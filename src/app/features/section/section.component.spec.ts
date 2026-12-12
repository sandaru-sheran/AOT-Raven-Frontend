import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { ApiFailure } from '../../core/api/api-error';
import { GeneratedAttemptResponse, SourcePackResponse, VerificationResponse } from '../../shared/models/api.models';
import { SectionView } from './section.component';

describe('Individual section', () => {
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let api: jasmine.SpyObj<AotrApi>;
  const missing = () => new ApiFailure('missing', 'Not found.', 404, null, null);
  const attempt: GeneratedAttemptResponse = {
    id: 'attempt-1', sectionId: 'first', type: 'QUIZ', state: 'ACTIVE', currentItem: 'Question',
    resultLine: null, evidence: null, createdAt: '2026-11-01T00:00:00Z', clearedAt: null,
  };
  const proof: VerificationResponse = {
    id: 'proof-1', sectionId: 'first', state: 'CLEARED_PENDING_REFLECTION',
    clearedAt: '2026-11-01T00:00:00Z', syncedAt: null,
  };
  beforeEach(() => {
    params = new BehaviorSubject(convertToParamMap({ sectionId: 'first' }));
    api = jasmine.createSpyObj<AotrApi>('AotrApi', [
      'packs', 'attempts', 'proof', 'audio', 'reflection', 'importPack', 'exportPrompt',
      'generateAttempt', 'submitAttempt', 'verifyAudio', 'completePenaltyLab', 'checkProof', 'submitReflection',
    ]);
    api.packs.and.returnValue(of([]));
    api.attempts.and.returnValue(of([]));
    api.proof.and.returnValue(throwError(missing));
    api.audio.and.returnValue(throwError(missing));
    api.reflection.and.returnValue(throwError(missing));
    TestBed.configureTestingModule({ providers: [
      { provide: AotrApi, useValue: api }, { provide: ActivatedRoute, useValue: { paramMap: params.asObservable() } },
    ] });
  });

  it('restores the current saved Pack for copying and download and retires it on import', () => {
    const current: SourcePackResponse = { id: 'old', sectionId: 'first', revision: 1, retired: false, content: 'Saved' };
    const newer = { ...current, id: 'new', revision: 2, content: 'New' };
    api.packs.and.returnValue(of([{ ...current, id: 'retired', retired: true }, current]));
    api.importPack.and.returnValue(of(newer));
    const fixture = TestBed.createComponent(SectionView); fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('button:nth-child(2)') as HTMLButtonElement).disabled).toBeFalse();
    const textarea = fixture.nativeElement.querySelector('textarea[name="pack"]') as HTMLTextAreaElement;
    textarea.value = 'AOTR-PACK v1'; textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.componentInstance['packText'] = 'AOTR-PACK v1';
    fixture.componentInstance['importPack']();
    fixture.detectChanges();
    expect(api.importPack).toHaveBeenCalledOnceWith('first', 'AOTR-PACK v1');
    expect(fixture.nativeElement.textContent).toContain('Pack revision 2 · CURRENT');
    expect(fixture.nativeElement.textContent).toContain('Pack revision 1 · RETIRED');
  });

  it('cancels old reads and mutations and clears previous section state on parameter changes', () => {
    const pending = new Subject<GeneratedAttemptResponse[]>();
    const importing = new Subject<SourcePackResponse>();
    api.attempts.withArgs('first').and.returnValue(pending);
    api.importPack.and.returnValue(importing);
    const fixture = TestBed.createComponent(SectionView); fixture.detectChanges();
    const textarea = fixture.nativeElement.querySelector('textarea[name="pack"]') as HTMLTextAreaElement;
    textarea.value = 'draft'; textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.componentInstance['packText'] = 'draft';
    fixture.componentInstance['importPack']();
    expect(pending.observed).toBeTrue();
    expect(importing.observed).toBeTrue();
    params.next(convertToParamMap({ sectionId: 'second' })); fixture.detectChanges();
    expect(pending.observed).toBeFalse();
    expect(importing.observed).toBeFalse();
    expect(api.packs).toHaveBeenCalledWith('second');
    expect(fixture.componentInstance['packText']).toBe('');
    expect((fixture.nativeElement.querySelector('button') as HTMLButtonElement).disabled).toBeFalse();
  });

  it('does not allow a new attempt while saved attempts are loading', () => {
    const pending = new Subject<GeneratedAttemptResponse[]>();
    api.attempts.and.returnValue(pending);
    const fixture = TestBed.createComponent(SectionView); fixture.detectChanges();
    const button = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(item => item.textContent?.includes('Generate Quiz'))!;
    expect(button.disabled).toBeTrue();
    pending.next([attempt]); pending.complete(); fixture.detectChanges();
    expect(button.disabled).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Question');
    expect(api.generateAttempt).not.toHaveBeenCalled();
  });

  it('does not offer Check Proof when the proof read failed', () => {
    api.proof.and.returnValue(throwError(() => new ApiFailure('network', 'Unavailable.', 0, null, null)));
    const fixture = TestBed.createComponent(SectionView); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[name="github"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Unavailable');
  });

  it('submits only valid server evidence and does not duplicate in-flight requests', () => {
    api.attempts.and.returnValue(of([attempt]));
    const pending = new Subject<GeneratedAttemptResponse>();
    api.submitAttempt.and.returnValue(pending);
    const fixture = TestBed.createComponent(SectionView); fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('input[name="result"]')!.closest('form') as HTMLFormElement;
    (form.querySelector('button') as HTMLButtonElement).click();
    expect(api.submitAttempt).not.toHaveBeenCalled();
    const input = form.querySelector('input')!;
    input.value = ' QUIZ_RESULT: score=4/5 '; input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.componentInstance['resultLine'] = ' QUIZ_RESULT: score=4/5 ';
    fixture.componentInstance['submit'](); fixture.componentInstance['submit']();
    expect(api.submitAttempt).toHaveBeenCalledOnceWith('attempt-1', 'QUIZ_RESULT: score=4/5');
    pending.next({ ...attempt, state: 'CLEARED', resultLine: 'QUIZ_RESULT: score=4/5' }); pending.complete();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[name="result"]')).toBeNull();
  });

  it('validates proof inputs and refreshes server proof after reflection', () => {
    api.audio.and.returnValue(of({ sectionId: 'first', resultLine: null, passed: true, tier: null,
      accessTokensRemaining: 2, penaltyLabRequired: false, hardeningModuleAwarded: false, transcriptExpiresAt: null }));
    const fixture = TestBed.createComponent(SectionView); fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const github = page.querySelector('input[name="github"]') as HTMLInputElement;
    const boss = page.querySelector('input[name="bossPassed"]') as HTMLInputElement;
    const score = page.querySelector('input[name="quizScore"]') as HTMLInputElement;
    const form = github.closest('form')!;
    boss.click(); score.value = '6'; score.dispatchEvent(new Event('input'));
    github.value = 'javascript:alert(1)'; github.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (form.querySelector('button') as HTMLButtonElement).click();
    expect(api.checkProof).not.toHaveBeenCalled();
    score.value = '5'; score.dispatchEvent(new Event('input'));
    github.value = 'https://github.com/owner/repo'; github.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    api.checkProof.and.returnValue(of(proof));
    fixture.componentInstance['quizScore'] = 5;
    fixture.componentInstance['bossPassed'] = true;
    fixture.componentInstance['githubProofUrl'] = 'https://github.com/owner/repo';
    fixture.componentInstance['checkProof'](); fixture.detectChanges();
    expect(api.checkProof).toHaveBeenCalledOnceWith('first', {
      quizScore: 5, bossPassed: true, audioPassed: true, githubProofUrl: 'https://github.com/owner/repo',
    });
    api.submitReflection.and.returnValue(of({ id: 'reflection', verificationId: 'proof-1', bulletOne: 'One', bulletTwo: 'Two' }));
    api.proof.and.returnValue(of({ ...proof, state: 'VERIFIED_AND_SYNCED' }));
    const reflection = page.querySelector('textarea[name="reflection"]') as HTMLTextAreaElement;
    reflection.value = 'Three-line reflection'; reflection.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.componentInstance['reflectionText'] = 'Three-line reflection';
    fixture.componentInstance['reflect'](); fixture.detectChanges();
    expect(api.submitReflection).toHaveBeenCalledOnceWith('proof-1', 'Three-line reflection');
    expect(page.textContent).toContain('Proof: VERIFIED_AND_SYNCED');
  });

  it('cancels outstanding section reads on destruction', () => {
    const pending = new Subject<SourcePackResponse[]>();
    api.packs.and.returnValue(pending);
    const fixture = TestBed.createComponent(SectionView); fixture.detectChanges();
    expect(pending.observed).toBeTrue();
    fixture.destroy();
    expect(pending.observed).toBeFalse();
  });
});