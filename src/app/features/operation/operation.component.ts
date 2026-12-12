import { Component, inject, input, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AotrApi } from '../../core/api/aotr-api';
import { OperationPhase, RavenCoreResponse, SemiFinalResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';
import { Observable, Subscription } from 'rxjs';

@Component({
  selector: 'app-operation',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './operation.component.html'
})
export class OperationView implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  readonly kind = input.required<'raven' | 'subject'>();
  readonly subjectId = input<string>('');
  protected readonly phases: OperationPhase[] = ['DESIGN', 'BUILD', 'BREAK', 'HARDEN', 'REPORT', 'DEFEND'];
  protected readonly operation = signal<SemiFinalResponse | RavenCoreResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly canStart = signal(false);
  protected drafts: Partial<Record<OperationPhase, string>> = {};
  private request?: Subscription;
  private mutation?: Subscription;
  protected evidence(phase: OperationPhase): string { return this.drafts[phase] ?? ''; }
  protected packs(): RavenCoreResponse['packs'] { return this.kind() === 'raven' ? (this.operation() as RavenCoreResponse)?.packs ?? [] : []; }
  protected finalToken(): string | null { return this.kind() === 'raven' ? (this.operation() as RavenCoreResponse)?.finalToken ?? null : null; }
  protected completeEvidence(): boolean {
    const evidence = this.operation()?.evidence;
    return !!evidence && this.phases.every(phase => evidence.some(item => item.phase === phase && typeof item.evidence === 'string' && !!item.evidence.trim()));
  }

  ngOnInit(): void { this.load(); }
  ngOnDestroy(): void { this.request?.unsubscribe(); this.mutation?.unsubscribe(); }
  private valid(value: SemiFinalResponse | RavenCoreResponse): boolean {
    return !!value && typeof value.id === 'string' && !!value.id.trim() && typeof value.status === 'string' &&
      !!value.status.trim() && Array.isArray(value.evidence) && value.evidence.every(item =>
        !!item && this.phases.includes(item.phase) && typeof item.evidence === 'string') &&
      (this.kind() !== 'raven' || Array.isArray((value as RavenCoreResponse).packs));
  }
  private accept(value: SemiFinalResponse | RavenCoreResponse, preserveDrafts = false): boolean {
    if (!this.valid(value)) { this.error.set('Invalid operation response. Please retry.'); return false; }
    this.operation.set(value);
    const saved = Object.fromEntries(value.evidence.map(item => [item.phase, item.evidence]));
    this.drafts = preserveDrafts ? { ...saved, ...this.drafts } : saved;
    return true;
  }
  protected load(): void {
    if (this.busy()) return;
    this.request?.unsubscribe();
    this.loading.set(true); this.error.set(''); this.operation.set(null); this.canStart.set(false); this.drafts = {};
    const request: Observable<SemiFinalResponse | RavenCoreResponse> = this.kind() === 'raven' ? this.api.ravenCore() : this.api.semiFinal(this.subjectId());
    this.request = request.subscribe({ next: value => { this.accept(value); this.loading.set(false); }, error: error => {
      if (error?.kind === 'missing') this.canStart.set(true);
      else this.error.set(failureMessage(error));
      this.loading.set(false);
    }, complete: () => {
      if (this.loading()) { this.error.set('Operation response was not received. Please retry.'); this.loading.set(false); }
    } });
  }
  protected start(): void {
    if (this.busy() || this.loading() || !this.canStart() || this.operation()) return;
    this.request?.unsubscribe();
    this.busy.set(true); this.error.set('');
    const request: Observable<SemiFinalResponse | RavenCoreResponse> = this.kind() === 'raven' ? this.api.startRavenCore() : this.api.startSemiFinal(this.subjectId());
    let received = false;
    this.mutation = request.subscribe({ next: value => { received = true; if (this.accept(value)) this.canStart.set(false); }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => {
      if (!received) this.error.set('Operation start was not confirmed. Please retry.');
      this.busy.set(false);
    } });
  }
  protected savePhase(phase: OperationPhase): void {
    const current = this.operation();
    const evidence = this.evidence(phase).trim();
    if (this.busy() || this.loading() || !current || current.status === 'CLEARED' || !this.phases.includes(phase) || !evidence || evidence.length > 4000) return;
    this.busy.set(true); this.error.set('');
    const request: Observable<SemiFinalResponse | RavenCoreResponse> = this.kind() === 'raven' ? this.api.ravenCorePhase(phase, evidence) : this.api.semiFinalPhase(this.subjectId(), phase, evidence);
    let received = false;
    this.mutation = request.subscribe({ next: value => {
      received = true;
      if (!this.valid(value) || value.id !== current.id || !value.evidence.some(item => item.phase === phase && item.evidence === evidence)) {
        this.error.set('Phase save was not confirmed. Please retry.'); return;
      }
      this.drafts[phase] = evidence;
      this.accept(value, true);
    }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => {
      if (!received) this.error.set('Phase save was not confirmed. Please retry.');
      this.busy.set(false);
    } });
  }
  protected evaluate(): void {
    const current = this.operation();
    if (this.busy() || this.loading() || !current || current.status === 'CLEARED' || !this.completeEvidence()) return;
    this.busy.set(true); this.error.set('');
    const request: Observable<SemiFinalResponse | RavenCoreResponse> = this.kind() === 'raven' ? this.api.evaluateRavenCore() : this.api.evaluateSemiFinal(this.subjectId());
    let received = false;
    this.mutation = request.subscribe({ next: value => {
      received = true;
      if (!this.valid(value) || value.id !== current.id) { this.error.set('Evaluation was not confirmed. Please retry.'); return; }
      this.accept(value, true);
    }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => {
      if (!received) this.error.set('Evaluation was not confirmed. Please retry.');
      this.busy.set(false);
    } });
  }
}
