import { TestBed } from '@angular/core/testing';
import { MockEvaluation, MockVerification } from './mock-verification.component';

describe('External evaluation preview', () => {
  for (const kind of ['Section Quiz', 'Section Audio Verification', 'Final Boss'] as MockEvaluation[]) {
    it(`generates a copyable prompt and accepts a pass for ${kind} without claiming server clearance`, () => {
      const fixture = TestBed.createComponent(MockVerification);
      fixture.componentRef.setInput('kind', kind);
      fixture.componentRef.setInput('target', 'Machine Learning');
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      expect(root.textContent).not.toContain('Local preview only');
      expect(root.textContent).not.toContain('a pasted verdict does not grant');
      const buttons = () => Array.from(root.querySelectorAll('button')) as HTMLButtonElement[];
      const evidence = root.querySelector(kind === 'Final Boss' ? 'input[type="url"]' : 'textarea:not([readonly])') as HTMLInputElement | HTMLTextAreaElement | null;
      if (evidence) {
        evidence.value = kind === 'Final Boss' ? 'https://github.com/example/model-demo' : 'I explained the model and its evaluation.';
        evidence.dispatchEvent(new Event('input')); fixture.detectChanges();
      }
      if (kind.includes('Audio')) {
        const audio = root.querySelector('input[type="url"]') as HTMLInputElement;
        audio.value = 'https://example.com/audio/recording.mp3'; audio.dispatchEvent(new Event('input')); fixture.detectChanges();
      }
      buttons()[0].click(); fixture.detectChanges();
      const prompt = root.querySelector('textarea[readonly]') as HTMLTextAreaElement;
      expect(prompt.value).toContain('Machine Learning');
      if (kind.includes('Audio')) expect(prompt.value).toContain('transcript');
      if (kind === 'Final Boss') expect(prompt.value).toContain('GitHub');
      const verdict = root.querySelector('input[placeholder="PASS or APPROVED"]') as HTMLInputElement;
      expect(buttons()[1].disabled).toBeTrue();
      verdict.value = 'PASS'; verdict.dispatchEvent(new Event('input')); fixture.detectChanges();
      buttons()[1].click(); fixture.detectChanges();
      expect(root.textContent).toContain('Demo completed');
      expect(root.textContent).toContain('Server verification is still required');
    });
  }

  for (const kind of ['Semi-Final Boss', 'Subject Audio Verification'] as MockEvaluation[]) {
    it(`requires a generated prompt and a six-character code for ${kind} without claiming server approval`, () => {
      const fixture = TestBed.createComponent(MockVerification);
      fixture.componentRef.setInput('kind', kind);
      fixture.componentRef.setInput('target', 'Machine Learning');
      fixture.componentRef.setInput('question', 'Explain how to detect overfitting.');
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      const buttons = () => Array.from(root.querySelectorAll('button')) as HTMLButtonElement[];
      expect(root.textContent).toContain('Explain how to detect overfitting.');
      expect(root.querySelector('input[type="url"]')).toBeNull();
      expect((root.querySelector('input[type="text"]') as HTMLInputElement).placeholder).toContain('First click Generate Prompt');
      expect(buttons()[1].disabled).toBeTrue();
      buttons()[0].click(); fixture.detectChanges();
      const prompt = root.querySelector('textarea[readonly]') as HTMLTextAreaElement;
      expect(prompt.value).toContain('Explain how to detect overfitting.');
      expect(prompt.value).toContain('paste their answer alongside this prompt');
      expect(prompt.value).toContain('6-character alphanumeric verification code');
      const code = root.querySelector('input[type="text"]') as HTMLInputElement;
      code.value = 'PASS'; code.dispatchEvent(new Event('input')); fixture.detectChanges();
      expect(buttons()[1].disabled).toBeTrue();
      code.value = 'A1B2C3'; code.dispatchEvent(new Event('input')); fixture.detectChanges();
      expect(buttons()[1].disabled).toBeFalse();
      fixture.componentRef.setInput('question', 'Explain data leakage.'); fixture.detectChanges();
      expect(buttons()[1].disabled).toBeTrue();
      buttons()[0].click(); fixture.detectChanges();
      code.value = 'A1B2C3'; code.dispatchEvent(new Event('input')); fixture.detectChanges();
      buttons()[1].click(); fixture.detectChanges();
      expect(root.textContent).toContain('Demo completed');
      expect(root.textContent).toContain('Server verification is still required');
    });
  }

  it('does not generate a subject verification prompt without a question', () => {
    const fixture = TestBed.createComponent(MockVerification);
    fixture.componentRef.setInput('kind', 'Semi-Final Boss'); fixture.componentRef.setInput('target', 'AI');
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('A question is required');
    expect((fixture.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement).disabled).toBeTrue();
  });

  it('rejects incidental PASS text and changes to evidence after prompt generation', () => {
    const fixture = TestBed.createComponent(MockVerification);
    fixture.componentRef.setInput('kind', 'Final Boss'); fixture.componentRef.setInput('target', 'AI');
    const emitted = jasmine.createSpy('approved'); fixture.componentInstance.approved.subscribe(emitted);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const repo = root.querySelector('input[type="url"]') as HTMLInputElement;
    repo.value = 'https://github.com/owner/repository'; repo.dispatchEvent(new Event('input')); fixture.detectChanges();
    (root.querySelector('button') as HTMLButtonElement).click(); fixture.detectChanges();
    const verdict = root.querySelector('input[placeholder="PASS or APPROVED"]') as HTMLInputElement;
    const verify = root.querySelectorAll('button')[1] as HTMLButtonElement;
    verdict.value = 'FAIL: not a PASS'; verdict.dispatchEvent(new Event('input')); fixture.detectChanges();
    expect(verify.disabled).toBeTrue();
    repo.value = 'https://github.com/owner/other'; repo.dispatchEvent(new Event('input')); fixture.detectChanges();
    verdict.value = 'PASS'; verdict.dispatchEvent(new Event('input')); fixture.detectChanges();
    expect(verify.disabled).toBeTrue();
    expect(emitted).not.toHaveBeenCalled();
  });
});