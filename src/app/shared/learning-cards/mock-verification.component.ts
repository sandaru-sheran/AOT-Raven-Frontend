import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

export type MockEvaluation = 'Section Quiz' | 'Section Audio Verification' | 'Semi-Final Boss' |
  'Subject Audio Verification' | 'Final Boss';

@Component({
  selector: 'app-mock-verification', standalone: true, imports: [FormsModule],
  template: `
    <div class="rv-verification" [attr.aria-label]="kind()">
      <p class="rv-lbl">{{ completed() ? 'Demo completed' : 'Awaiting external evaluation' }}</p>
      @if (subjectChallenge()) {
        <p class="rv-text"><strong>{{ kind() === 'Semi-Final Boss' ? 'Question:' : 'Audio verification question:' }}</strong> {{ question() || 'No question assigned.' }}</p>
      }
      @if (kind() === 'Final Boss') {
        <label class="rv-field">GitHub repository URL
          <input type="url" [ngModel]="repository()" (ngModelChange)="repository.set($event)" placeholder="https://github.com/user/repository">
        </label>
      }
      @if (kind() === 'Section Audio Verification') {
        <label class="rv-field">Audio upload URL (externally hosted HTTPS file)
          <input type="url" [ngModel]="audioUrl()" (ngModelChange)="audioUrl.set($event)" placeholder="https://example.com/audio/recording.mp3">
        </label>
        <label class="rv-field">Audio transcript (text for the external evaluator)
          <textarea rows="3" [ngModel]="transcript()" (ngModelChange)="transcript.set($event)"></textarea>
        </label>
      }
      <button type="button" class="rv-btn" (click)="generate()">Generate Prompt</button>
      @if (prompt()) {
        <label class="rv-field">Generated prompt — select and copy
          <textarea readonly rows="6" [value]="prompt()"></textarea>
        </label>
        @if (!subjectChallenge()) {
          <label class="rv-field">Paste external Pass/Approval verdict
            <input type="text" [ngModel]="verdict()" (ngModelChange)="verdict.set($event)" placeholder="PASS or APPROVED">
          </label>
          <button type="button" class="rv-btn" [disabled]="!canVerify()" (click)="verify()">Verify</button>
        }
      }
      @if (subjectChallenge()) {
        <div class="rv-field" style="display:flex; gap:10px; align-items:end; flex-wrap:wrap;">
          <label class="rv-field" style="flex:1; min-width:220px;">Verification code
            <input type="text" [ngModel]="verdict()" (ngModelChange)="verdict.set($event)" placeholder="First click Generate Prompt, paste it alongside your answer into an AI chatbot, then enter the verification code">
          </label>
          <button type="button" class="rv-btn" [disabled]="!canVerify()" (click)="verify()">Verify</button>
        </div>
      }
      @if (message()) { <p role="status" [class.success]="completed()">{{ message() }}</p> }
    </div>
  `,
})
export class MockVerification {
  readonly kind = input.required<MockEvaluation>();
  readonly target = input.required<string>();
  readonly question = input('');
  /** Local demonstration only; never interpret this event as server proof. */
  readonly approved = output<string | null>();
  protected readonly repository = signal('');
  protected readonly audioUrl = signal('');
  protected readonly transcript = signal('');
  protected readonly verdict = signal('');
  protected readonly prompt = signal('');
  private readonly promptedEvidence = signal('');
  protected readonly completed = signal(false);
  protected readonly message = signal('');
  protected readonly subjectChallenge = computed(() => this.kind() === 'Semi-Final Boss' || this.kind() === 'Subject Audio Verification');
  protected readonly canVerify = computed(() => !!this.prompt() &&
    (this.subjectChallenge() ? /^[A-Z0-9]{6}$/i.test(this.verdict().trim()) : /^(PASS|APPROVED|APPROVAL)$/i.test(this.verdict().trim())) &&
    (this.subjectChallenge() ? !!this.question().trim() : !this.kind().includes('Audio') || this.validAudioUrl()) &&
    (this.kind() !== 'Final Boss' || this.validRepository()) &&
    this.promptedEvidence() === this.evidence() && this.target().trim().length > 0);

  private evidence(): string {
    return this.subjectChallenge() ? `${this.target()}\n${this.question().trim()}` : this.kind() === 'Final Boss' ? this.repository().trim() : this.kind().includes('Audio')
      ? `${this.audioUrl().trim()}\n${this.transcript().trim()}` : this.target();
  }

  private validAudioUrl(): boolean {
    try { const url = new URL(this.audioUrl().trim()); return url.protocol === 'https:' && !!url.hostname; }
    catch { return false; }
  }

  private validRepository(): boolean {
    try {
      const url = new URL(this.repository().trim());
      return url.protocol === 'https:' && url.hostname === 'github.com' && !url.username && !url.password &&
        /^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname) && !url.search && !url.hash;
    } catch { return false; }
  }

  protected generate(): void {
    this.completed.set(false); this.verdict.set(''); this.message.set(''); this.promptedEvidence.set('');
    if (!this.target().trim()) {
      this.prompt.set(''); this.message.set('A target is required to generate this prompt.'); return;
    }
    if (this.subjectChallenge()) {
      if (!this.question().trim()) {
        this.prompt.set(''); this.message.set('A question is required to generate this prompt.'); return;
      }
      this.prompt.set(`You are an independent learning evaluator. Subject: ${this.target()}. ${this.kind() === 'Semi-Final Boss' ? 'Semi-Final Boss question' : 'Subject audio verification question'}: ${this.question().trim()}\n\nThe learner will paste their answer alongside this prompt into an AI chatbot. Evaluate the answer for correctness, reasoning and understanding of the question. If the answer is correct, reply ONLY with a unique 6-character alphanumeric verification code. If it is not correct, explain what needs improvement and do not provide a code. This is a local demo: a code does not grant AOTR server clearance.`);
      this.promptedEvidence.set(this.evidence());
      return;
    }
    if (this.kind() === 'Final Boss' && !this.validRepository()) {
      this.prompt.set(''); this.message.set('Enter a valid public GitHub repository URL to generate this prompt.'); return;
    }
    if (this.kind().includes('Audio') && (!this.validAudioUrl() || !this.transcript().trim())) {
      this.prompt.set(''); this.message.set('Enter an HTTPS audio upload URL and transcript to generate this prompt.'); return;
    }
    const task = this.kind() === 'Final Boss'
      ? `Review this GitHub repository for a final project: ${this.repository().trim()}. Evaluate the code, tests and documentation.`
      : this.kind().includes('Audio')
        ? `Evaluate this ${this.kind() === 'Subject Audio Verification' ? 'subject brief' : 'section explanation'} transcript: ${this.transcript().trim()}. Audio: ${this.audioUrl().trim()}. Check accuracy and clarity.`
        : `Evaluate my ${this.kind()} for ${this.target()}. Check correctness, reasoning and evidence.`;
    this.prompt.set(`You are an independent learning evaluator. Topic: ${this.target()}. ${task} Return PASS or FAIL with brief reasons. This demo prompt does not submit evidence to AOTR.`);
    this.promptedEvidence.set(this.evidence());
  }

  protected verify(): void {
    if (!this.canVerify()) return;
    this.completed.set(true);
    this.approved.emit(this.kind().includes('Audio') ? this.audioUrl().trim() : this.kind() === 'Final Boss' ? this.repository().trim() : null);
    this.message.set('Demo completed. Server verification is still required for real clearance.');
  }
}
