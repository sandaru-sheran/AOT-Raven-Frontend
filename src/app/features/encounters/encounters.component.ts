import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { EncounterResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-encounter-view',
  standalone: true,
  templateUrl: './encounters.component.html'
})
export class EncounterView implements OnInit {
  private readonly api = inject(AotrApi);
  private readonly destroyRef = inject(DestroyRef);
  private read?: Subscription;
  private mutation?: Subscription;
  private mutationConfirmed = false;
  protected readonly encounters = signal<EncounterResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  constructor() { this.destroyRef.onDestroy(() => { this.read?.unsubscribe(); this.mutation?.unsubscribe(); }); }
  ngOnInit(): void { this.load(); }
  protected load(): void {
    if (this.busy()) return;
    this.read?.unsubscribe();
    this.encounters.set([]);
    this.loading.set(true); this.error.set('');
    this.read = this.api.dueEncounters().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: values => {
        if (!Array.isArray(values) || values.some(value => !value || typeof value.id !== 'string' ||
          !value.id.trim() || typeof value.skillName !== 'string' || typeof value.dueAt !== 'string' ||
          typeof value.state !== 'string')) {
          this.error.set('Invalid due encounters response.');
          return;
        }
        this.encounters.set(values);
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
      complete: () => this.loading.set(false),
    });
  }
  protected change(id: string, state: 'BLOCKED' | 'SNOOZED'): void {
    if (this.busy() || this.loading() || this.error() ||
      !this.encounters().some(encounter => encounter.id === id && encounter.state === 'DUE')) return;
    this.read?.unsubscribe();
    this.mutationConfirmed = false;
    this.busy.set(true); this.error.set('');
    this.mutation = this.api.changeEncounter(id, state).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        if (!result || result.id !== id || result.state !== state) {
          this.error.set('Encounter change was not confirmed by the server.');
          return;
        }
        this.mutationConfirmed = true;
        this.encounters.update(values => values.filter(encounter => encounter.id !== id));
      },
      error: error => { this.error.set(failureMessage(error)); this.busy.set(false); },
      complete: () => {
        this.busy.set(false);
        if (this.mutationConfirmed && !this.error()) this.load();
        else if (!this.error()) this.error.set('Encounter change was not confirmed by the server.');
      },
    });
  }
}
