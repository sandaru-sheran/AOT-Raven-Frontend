import { Component, inject, OnInit, signal } from '@angular/core';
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
  protected readonly encounters = signal<EncounterResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  ngOnInit(): void { this.load(); }
  protected load(): void {
    this.loading.set(true); this.error.set('');
    this.api.dueEncounters().subscribe({ next: values => this.encounters.set(values), error: error => { this.error.set(failureMessage(error)); this.loading.set(false); }, complete: () => this.loading.set(false) });
  }
  protected change(id: string, state: 'BLOCKED' | 'SNOOZED'): void {
    this.busy.set(true); this.error.set('');
    this.api.changeEncounter(id, state).subscribe({ next: () => this.load(), error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
}
