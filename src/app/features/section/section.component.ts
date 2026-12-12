import { Component, inject, signal, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { ApiFailure } from '../../core/api/api-error';
import { AudioVerificationResponse, GeneratedAttemptResponse, SourcePackResponse, VerificationResponse, ReflectionResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';
import { InputModeService } from '../../core/input/input-mode.service';
import { MockVerification } from '../../shared/learning-cards/mock-verification.component';

@Component({
  selector: 'app-section-view',
  standalone: true,
  imports: [FormsModule, MockVerification],
  templateUrl: './section.component.html',
  styleUrl: './section.component.css'
})
export class SectionView implements OnDestroy {
  private readonly api = inject(AotrApi);
  private readonly inputMode = inject(InputModeService);
  private readonly route = inject(ActivatedRoute);
  private readonly routeChanges: Subscription;
  private sectionRequests = new Subscription();
  private id = '';
  protected readonly sectionName = signal('Section');
  protected readonly openEvaluations = signal<Record<string, boolean>>({});
  protected evaluationOpen(name: string): boolean { return this.openEvaluations()[name] ?? false; }
  protected toggleEvaluation(name: string): void {
    this.openEvaluations.update(current => ({ ...current, [name]: !this.evaluationOpen(name) }));
  }
  protected packText = '';
  protected resultLine = '';
  protected transcript = '';
  protected readonly pack = signal<SourcePackResponse | null>(null);
  protected readonly packs = signal<SourcePackResponse[]>([]);
  protected readonly packsLoading = signal(true);
  protected readonly attempt = signal<GeneratedAttemptResponse | null>(null);
  protected readonly attempts = signal<GeneratedAttemptResponse[]>([]);
  protected readonly attemptsLoading = signal(true);
  protected readonly proof = signal<VerificationResponse | null>(null);
  protected readonly proofLoading = signal(true);
  protected readonly proofAvailable = signal(false);
  protected readonly reflection = signal<ReflectionResponse | null>(null);
  protected reflectionText = '';
  protected githubProofUrl = '';
  protected quizScore = 4;
  protected bossPassed = false;
  protected readonly audio = signal<AudioVerificationResponse | null>(null);
  protected readonly audioLoading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly workflowMessage = signal('');
  constructor() {
    this.routeChanges = this.route.paramMap.subscribe(params => {
      this.sectionRequests.unsubscribe();
      this.sectionRequests = new Subscription();
      this.id = params.get('sectionId') ?? '';
      this.sectionName.set(this.id ? (history.state?.sectionId === this.id && typeof history.state?.sectionName === 'string' ? history.state.sectionName : this.id) : '');
      this.pack.set(null); this.packs.set([]); this.packsLoading.set(true);
      this.attempt.set(null); this.attempts.set([]); this.attemptsLoading.set(true);
      this.proof.set(null); this.proofLoading.set(true); this.proofAvailable.set(false); this.reflection.set(null);
      this.packText = ''; this.resultLine = ''; this.reflectionText = ''; this.githubProofUrl = '';
      this.quizScore = 4; this.bossPassed = false; this.error.set(''); this.workflowMessage.set('');
      this.openEvaluations.set({}); this.busy.set(false);
      this.audio.set(null); this.audioLoading.set(true); this.transcript = '';
      if (!this.id) {
        this.packsLoading.set(false); this.attemptsLoading.set(false);
        this.proofLoading.set(false); this.audioLoading.set(false);
        this.error.set('Section not found.'); return;
      }
      this.track(this.api.packs(this.id).subscribe({ next: value => {
        this.packs.set(value);
        this.pack.set(value.find(item => !item.retired) ?? null);
      }, error: error => { this.error.set(failureMessage(error)); this.packsLoading.set(false); }, complete: () => this.packsLoading.set(false) }));
      this.track(this.api.attempts(this.id).subscribe({ next: value => { this.attempts.set(value); this.attempt.set(value.find(item => item.state === 'ACTIVE') ?? null); }, error: error => { this.error.set(failureMessage(error)); this.attemptsLoading.set(false); }, complete: () => this.attemptsLoading.set(false) }));
      this.track(this.api.proof(this.id).subscribe({ next: value => { this.proof.set(value); this.proofAvailable.set(true); if (value) this.loadReflection(value.id); }, error: error => {
        this.proofAvailable.set(error instanceof ApiFailure && error.kind === 'missing');
        if (!(error instanceof ApiFailure && error.kind === 'missing')) this.error.set(failureMessage(error));
        this.proofLoading.set(false);
      }, complete: () => this.proofLoading.set(false) }));
      this.track(this.api.audio(this.id).subscribe({ next: value => this.audio.set(value), error: error => {
        if (!(error instanceof ApiFailure && error.kind === 'missing')) this.error.set(failureMessage(error));
        this.audioLoading.set(false);
      }, complete: () => this.audioLoading.set(false) }));
    });
  }
  private track(request: Subscription): void { this.sectionRequests.add(request); }
  ngOnDestroy(): void { this.routeChanges.unsubscribe(); this.sectionRequests.unsubscribe(); }
  protected importPack(): void {
    if (!this.id || this.busy() || !this.packText.trim()) return;
    this.busy.set(true); this.error.set('');
    this.track(this.api.importPack(this.id, this.packText).subscribe({ next: pack => { this.pack.set(pack); this.packs.update(values => [pack, ...values.map(item => ({ ...item, retired: true }))]); }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) }));
  }
  protected copyPromptPack(): void {
    if (!this.id || this.busy()) return;
    this.busy.set(true); this.error.set(''); this.workflowMessage.set('');
    const id = this.id;
    this.track(this.api.exportPrompt({ promptType: 'section', targetId: id }).subscribe({
      next: async result => {
        try { await navigator.clipboard.writeText(result.content); if (this.id === id) this.workflowMessage.set('Prompt Pack copied.'); }
        catch { if (this.id === id) this.workflowMessage.set('Clipboard unavailable; Prompt Pack was generated successfully.'); }
      },
      error: error => { this.error.set(failureMessage(error)); this.busy.set(false); },
      complete: () => this.busy.set(false),
    }));
  }
  protected openChatImport(): void {
    this.workflowMessage.set('Run `chat-import section` in the terminal to open the nano buffer.');
  }
  protected generate(type: 'quiz' | 'boss-fight'): void {
    if (!this.id || this.busy() || this.attempt() || this.attemptsLoading()) return;
    this.busy.set(true); this.error.set('');
    this.track(this.api.generateAttempt(this.id, type).subscribe({ next: value => { this.attempt.set(value.state === 'ACTIVE' ? value : null); this.attempts.update(values => [value, ...values]); }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) }));
  }
  protected submit(): void {
    const current = this.attempt(); if (!current || current.state !== 'ACTIVE' || this.busy() || !this.resultLine.trim()) return;
    this.busy.set(true); this.error.set('');
    this.track(this.api.submitAttempt(current.id, this.resultLine.trim()).subscribe({ next: value => { this.attempt.set(value.state === 'ACTIVE' ? value : null); this.attempts.update(values => values.map(item => item.id === value.id ? value : item)); this.resultLine = ''; }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) }));
  }
  protected verifyTranscript(): void {
    if (!this.id || this.busy() || !this.transcript.trim() || this.transcript.length > 12000 || this.audio()?.penaltyLabRequired) return;
    this.busy.set(true); this.error.set('');
    this.track(this.api.verifyAudio(this.id, this.transcript).subscribe({ next: value => { this.audio.set(value); this.transcript = ''; }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) }));
  }
  protected penaltyLab(): void {
    if (!this.id || this.busy() || !this.audio()?.penaltyLabRequired) return;
    this.busy.set(true); this.error.set('');
    this.track(this.api.completePenaltyLab(this.id).subscribe({ next: value => this.audio.set(value), error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) }));
  }
  protected checkProof(): void {
    if (!this.id || this.busy() || this.proofLoading() || !this.proofAvailable() || this.proof() ||
      !this.audio()?.passed || !this.bossPassed || !Number.isInteger(this.quizScore) ||
      this.quizScore < 4 || this.quizScore > 5 || !this.validGithubUrl()) return;
    this.busy.set(true); this.error.set('');
    this.track(this.api.checkProof(this.id, { quizScore: this.quizScore, bossPassed: this.bossPassed, audioPassed: true, githubProofUrl: this.githubProofUrl.trim() }).subscribe({
      next: value => {
        this.proof.set(value);
        this.proofAvailable.set(true);
        if (value.unlocks?.includes('KEYBOARD_ONLY')) {
          this.inputMode.setMode('KEYBOARD_ONLY', true);
        }
      }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false),
    }));
  }
  protected validGithubUrl(): boolean {
    try {
      const url = new URL(this.githubProofUrl.trim());
      return url.protocol === 'https:' && url.hostname === 'github.com' && !url.username && !url.password &&
        /^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname) && !url.search && !url.hash && this.githubProofUrl.length <= 2048;
    } catch { return false; }
  }
  protected validQuizScore(): boolean { return Number.isInteger(this.quizScore) && this.quizScore >= 4 && this.quizScore <= 5; }
  private loadReflection(id: string): void {
    this.track(this.api.reflection(id).subscribe({ next: value => this.reflection.set(value), error: error => {
      if (!(error instanceof ApiFailure && error.kind === 'missing')) this.error.set(failureMessage(error));
    } }));
  }
  protected reflect(): void {
    const current = this.proof(); if (!current || current.state !== 'CLEARED_PENDING_REFLECTION' || this.busy() ||
      !this.reflectionText.trim() || this.reflectionText.length > 2000) return;
    this.busy.set(true); this.error.set('');
    this.track(this.api.submitReflection(current.id, this.reflectionText).subscribe({ next: value => {
      this.reflection.set(value); this.reflectionText = '';
      this.track(this.api.proof(this.id).subscribe({ next: proof => this.proof.set(proof), error: error => this.error.set(failureMessage(error)) }));
    }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) }));
  }
  protected async copy(): Promise<void> {
    if (!this.pack()) return;
    const id = this.id;
    try { await navigator.clipboard.writeText(this.pack()!.content); } catch {
      if (this.id === id) this.error.set('Clipboard access is unavailable. Select text from the Pack viewer instead.');
    }
  }
  protected download(): void {
    const content = this.pack()?.content; if (!content) return;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'aotr-pack.txt'; link.click();
    URL.revokeObjectURL(url);
  }
}
