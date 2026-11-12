import { Component, inject, input, output, OnChanges, OnDestroy, SimpleChanges, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { ApiFailure } from '../../core/api/api-error';
import { SubjectAttemptResponse, SubjectAudioResponse, SubjectResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-subject-verification',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './subject-verification.component.html',
})
export class SubjectVerificationView implements OnChanges, OnDestroy {
  private readonly api = inject(AotrApi);
  readonly subject = input.required<SubjectResponse>();
  readonly updated = output<SubjectResponse>();
  protected readonly attempts = signal<SubjectAttemptResponse[]>([]);
  protected readonly audio = signal<SubjectAudioResponse | null>(null);
  protected readonly loading = signal(false);
  protected readonly unavailable = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly refreshing = signal(false);
  protected resultLine = '';
  protected transcript = '';
  private reads?: Subscription;
  private statusRequest?: Subscription;
  private lastId = '';
  private mutation?: Subscription;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['subject'] && this.subject()?.id && this.subject().id !== this.lastId) {
      this.mutation?.unsubscribe(); this.statusRequest?.unsubscribe(); this.busy.set(false); this.message.set(''); this.refreshing.set(false);
      this.lastId = this.subject().id;
      this.attempts.set([]); this.audio.set(null); this.resultLine = ''; this.transcript = '';
      this.load();
    }
  }
  ngOnDestroy(): void { this.reads?.unsubscribe(); this.mutation?.unsubscribe(); this.statusRequest?.unsubscribe(); }

  protected active(): SubjectAttemptResponse | undefined { return this.attempts().find(item => item.state === 'ACTIVE'); }

  protected load(): void {
    this.reads?.unsubscribe();
    this.loading.set(true); this.error.set(''); this.unavailable.set(false);
    const id = this.subject().id;
    this.reads = forkJoin({ attempts: this.api.subjectAttempts(id), audio: this.api.subjectAudio(id), subject: this.api.subjectVerification(id) }).subscribe({
      next: value => {
        if (this.subject().id !== id) return;
        this.attempts.set(value.attempts); this.audio.set(value.audio); this.updated.emit(value.subject);
      },
      error: error => {
        if (this.subject().id !== id) return;
        if (error instanceof ApiFailure && error.kind === 'missing') this.unavailable.set(true);
        else this.error.set(failureMessage(error));
        this.loading.set(false);
      },
      complete: () => { if (this.subject().id === id) this.loading.set(false); },
    });
  }

  protected generate(type: 'quiz' | 'boss-fight'): void {
    if (this.busy() || this.loading() || this.unavailable() || this.active()) return;
    this.busy.set(true); this.error.set(''); this.message.set('');
    const id = this.subject().id;
    this.mutation = this.api.generateSubjectAttempt(id, type).subscribe({
      next: value => { if (this.subject().id === id) this.attempts.update(items => [value, ...items]); },
      error: error => { if (this.subject().id === id) { this.error.set(failureMessage(error)); this.busy.set(false); } },
      complete: () => { if (this.subject().id === id) this.busy.set(false); },
    });
  }

  protected submit(): void {
    const active = this.active();
    if (!active || !this.resultLine.trim() || this.busy()) return;
    this.busy.set(true); this.error.set('');
    const id = this.subject().id;
    this.mutation = this.api.submitSubjectAttempt(active.id, this.resultLine.trim()).subscribe({
      next: value => { if (this.subject().id === id) { this.attempts.update(items => items.map(item => item.id === value.id ? value : item)); this.resultLine = ''; this.refreshStatus(); } },
      error: error => { if (this.subject().id === id) { this.error.set(failureMessage(error)); this.busy.set(false); } },
      complete: () => { if (this.subject().id === id) this.busy.set(false); },
    });
  }

  protected verifyAudio(): void {
    if (this.busy() || this.loading() || this.unavailable() || !this.transcript.trim()) return;
    this.busy.set(true); this.error.set('');
    const id = this.subject().id;
    this.mutation = this.api.verifySubjectAudio(id, this.transcript.trim()).subscribe({
      next: value => { if (this.subject().id === id) { this.audio.set(value); this.transcript = ''; this.refreshStatus(); } },
      error: error => { if (this.subject().id === id) { this.error.set(failureMessage(error)); this.busy.set(false); } },
      complete: () => { if (this.subject().id === id) this.busy.set(false); },
    });
  }

  private refreshStatus(): void {
    const id = this.subject().id;
    this.refreshing.set(true);
    this.statusRequest?.unsubscribe();
    this.statusRequest = this.api.subjectVerification(id).subscribe({
      next: value => { if (this.subject().id === id) { this.updated.emit(value); this.message.set('Verification state refreshed from the server.'); } },
      error: error => { if (this.subject().id === id) { this.error.set(failureMessage(error)); this.refreshing.set(false); } },
      complete: () => { if (this.subject().id === id) this.refreshing.set(false); },
    });
  }
}