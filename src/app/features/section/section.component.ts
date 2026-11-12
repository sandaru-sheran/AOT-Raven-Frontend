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
  private get id(): string { return this.route.snapshot.paramMap.get('sectionId') || ''; }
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
    this.routeChanges = this.route.paramMap.subscribe(() => {
      this.sectionName.set(history.state?.sectionName || this.id);
      this.pack.set(null); this.packs.set([]); this.packsLoading.set(true);
      this.attempt.set(null); this.attempts.set([]); this.attemptsLoading.set(true);
      this.proof.set(null); this.proofLoading.set(true); this.reflection.set(null);
      this.packText = ''; this.resultLine = ''; this.error.set('');
      this.audio.set(null); this.audioLoading.set(true); this.transcript = '';
      this.api.packs(this.id).subscribe({ next: value => this.packs.set(value), error: error => { this.error.set(failureMessage(error)); this.packsLoading.set(false); }, complete: () => this.packsLoading.set(false) });
      this.api.attempts(this.id).subscribe({ next: value => { this.attempts.set(value); this.attempt.set(value.find(item => item.state === 'ACTIVE') ?? null); }, error: error => { this.error.set(failureMessage(error)); this.attemptsLoading.set(false); }, complete: () => this.attemptsLoading.set(false) });
      this.api.proof(this.id).subscribe({ next: value => { this.proof.set(value); if (value) this.loadReflection(value.id); }, error: error => {
        if (!(error instanceof ApiFailure && error.kind === 'missing')) this.error.set(failureMessage(error));
        this.proofLoading.set(false);
      }, complete: () => this.proofLoading.set(false) });
      this.api.audio(this.id).subscribe({ next: value => this.audio.set(value), error: error => {
        this.error.set(error instanceof ApiFailure && error.kind === 'missing' ? '' : failureMessage(error));
        this.audioLoading.set(false);
      }, complete: () => this.audioLoading.set(false) });
    });
  }
  ngOnDestroy(): void { this.routeChanges.unsubscribe(); }
  protected importPack(): void {
    this.busy.set(true); this.error.set('');
    this.api.importPack(this.id, this.packText).subscribe({ next: pack => { this.pack.set(pack); this.packs.update(values => [pack, ...values]); }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
  protected copyPromptPack(): void {
    this.api.exportPrompt({ promptType: 'section', targetId: this.id }).subscribe({
      next: async result => {
        try { await navigator.clipboard.writeText(result.content); this.workflowMessage.set('Prompt Pack copied.'); }
        catch { this.workflowMessage.set('Clipboard unavailable; Prompt Pack was generated successfully.'); }
      },
      error: error => this.error.set(failureMessage(error)),
    });
  }
  protected openChatImport(): void {
    this.workflowMessage.set('Run `chat-import section` in the terminal to open the nano buffer.');
  }
  protected generate(type: 'quiz' | 'boss-fight'): void {
    this.busy.set(true); this.error.set('');
    this.api.generateAttempt(this.id, type).subscribe({ next: value => { this.attempt.set(value); this.attempts.update(values => [value, ...values]); }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
  protected submit(): void {
    const current = this.attempt(); if (!current) return;
    this.busy.set(true); this.error.set('');
    this.api.submitAttempt(current.id, this.resultLine).subscribe({ next: value => { this.attempt.set(value.state === 'ACTIVE' ? value : null); this.attempts.update(values => values.map(item => item.id === value.id ? value : item)); }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
  protected verifyTranscript(): void {
    this.busy.set(true); this.error.set('');
    this.api.verifyAudio(this.id, this.transcript).subscribe({ next: value => { this.audio.set(value); this.transcript = ''; }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
  protected penaltyLab(): void {
    this.busy.set(true); this.error.set('');
    this.api.completePenaltyLab(this.id).subscribe({ next: value => this.audio.set(value), error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
  protected checkProof(): void {
    if (this.busy() || !this.audio()?.passed) return;
    this.busy.set(true); this.error.set('');
    this.api.checkProof(this.id, { quizScore: this.quizScore, bossPassed: this.bossPassed, audioPassed: true, githubProofUrl: this.githubProofUrl }).subscribe({
      next: value => {
        this.proof.set(value);
        if (value.unlocks?.includes('KEYBOARD_ONLY')) {
          this.inputMode.setMode('KEYBOARD_ONLY', true);
        }
      }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false),
    });
  }
  private loadReflection(id: string): void {
    this.api.reflection(id).subscribe({ next: value => this.reflection.set(value), error: error => {
      if (!(error instanceof ApiFailure && error.kind === 'missing')) this.error.set(failureMessage(error));
    } });
  }
  protected reflect(): void {
    const current = this.proof(); if (!current || this.busy()) return;
    this.busy.set(true); this.error.set('');
    this.api.submitReflection(current.id, this.reflectionText).subscribe({ next: value => {
      this.reflection.set(value); this.reflectionText = '';
      this.api.proof(this.id).subscribe({ next: proof => this.proof.set(proof), error: error => this.error.set(failureMessage(error)) });
    }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
  protected async copy(): Promise<void> {
    if (!this.pack()) return;
    try { await navigator.clipboard.writeText(this.pack()!.content); } catch { this.error.set('Clipboard access is unavailable. Select text from the Pack viewer instead.'); }
  }
  protected download(): void {
    const content = this.pack()?.content; if (!content) return;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'aotr-pack.txt'; link.click();
    URL.revokeObjectURL(url);
  }
}
