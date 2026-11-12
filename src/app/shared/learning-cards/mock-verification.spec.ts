import { TestBed } from '@angular/core/testing';
import { MockEvaluation, MockVerification } from './mock-verification.component';

describe('External evaluation preview', () => {
  for (const kind of ['Section Quiz', 'Section Audio Verification', 'Semi-Final Boss',
    'Subject Audio Verification', 'Final Boss'] as MockEvaluation[]) {
    it(`generates a copyable prompt and accepts a pass for ${kind} without claiming server clearance`, () => {
      const fixture = TestBed.createComponent(MockVerification);
      fixture.componentRef.setInput('kind', kind);
      fixture.componentRef.setInput('target', 'Machine Learning');
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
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