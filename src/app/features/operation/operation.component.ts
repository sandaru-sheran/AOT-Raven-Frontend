import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AotrApi } from '../../core/api/aotr-api';
import { OperationPhase, RavenCoreResponse, SemiFinalResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-operation',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './operation.component.html'
})
export class OperationView implements OnInit {
  private readonly api = inject(AotrApi);
  readonly kind = input.required<'raven' | 'subject'>();
  readonly subjectId = input<string>('');
  protected readonly phases: OperationPhase[] = ['DESIGN', 'BUILD', 'BREAK', 'HARDEN', 'REPORT', 'DEFEND'];
  protected readonly operation = signal<SemiFinalResponse | RavenCoreResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected drafts: Partial<Record<OperationPhase, string>> = {};
  protected evidence(phase: OperationPhase): string { return this.drafts[phase] ?? ''; }
  protected packs(): RavenCoreResponse['packs'] { return this.kind() === 'raven' ? (this.operation() as RavenCoreResponse)?.packs ?? [] : []; }
  protected finalToken(): string | null { return this.kind() === 'raven' ? (this.operation() as RavenCoreResponse)?.finalToken ?? null : null; }

  ngOnInit(): void { this.load(); }
  private accept(value: SemiFinalResponse | RavenCoreResponse): void {
    this.operation.set(value);
    this.drafts = Object.fromEntries(value.evidence.map(item => [item.phase, item.evidence]));
  }
  protected load(): void {
    this.loading.set(true); this.error.set(''); this.operation.set(null);
    const request: Observable<SemiFinalResponse | RavenCoreResponse> = this.kind() === 'raven' ? this.api.ravenCore() : this.api.semiFinal(this.subjectId());
    request.subscribe({ next: value => this.accept(value), error: error => {
      if (!(error?.kind === 'missing')) this.error.set(failureMessage(error));
      this.loading.set(false);
    }, complete: () => this.loading.set(false) });
  }
  protected start(): void {
    if (this.busy()) return;
    this.busy.set(true); this.error.set('');
    const request: Observable<SemiFinalResponse | RavenCoreResponse> = this.kind() === 'raven' ? this.api.startRavenCore() : this.api.startSemiFinal(this.subjectId());
    request.subscribe({ next: value => this.accept(value), error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
  protected savePhase(phase: OperationPhase): void {
    if (this.busy() || !this.evidence(phase).trim()) return;
    this.busy.set(true); this.error.set('');
    const request: Observable<SemiFinalResponse | RavenCoreResponse> = this.kind() === 'raven' ? this.api.ravenCorePhase(phase, this.evidence(phase)) : this.api.semiFinalPhase(this.subjectId(), phase, this.evidence(phase));
    request.subscribe({ next: value => this.accept(value), error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
  protected evaluate(): void {
    if (this.busy()) return;
    this.busy.set(true); this.error.set('');
    const request: Observable<SemiFinalResponse | RavenCoreResponse> = this.kind() === 'raven' ? this.api.evaluateRavenCore() : this.api.evaluateSemiFinal(this.subjectId());
    request.subscribe({ next: value => this.accept(value), error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
}
