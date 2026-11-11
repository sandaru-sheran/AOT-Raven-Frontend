import { Component, inject, OnInit, signal } from '@angular/core';
import { AotrApi } from '../../core/api/aotr-api';
import { CareerSkillResponse, PortfolioSyncStatusResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-career-view',
  standalone: true,
  templateUrl: './career.component.html'
})
export class CareerView implements OnInit {
  private readonly api = inject(AotrApi);
  protected readonly skills = signal<CareerSkillResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly syncStatuses = signal<PortfolioSyncStatusResponse[]>([]);
  protected readonly organization = signal<'tier' | 'path'>('tier');
  ngOnInit(): void { this.load(); }
  protected load(): void {
    this.loading.set(true); this.error.set(''); this.skills.set([]);
    this.api.verifiedSkills().subscribe({ next: skills => this.skills.set(skills.filter(skill => skill.verified && !skill.lockedBaseline)), error: error => { this.error.set(failureMessage(error)); this.loading.set(false); }, complete: () => this.loading.set(false) });
    this.api.syncStatuses().subscribe({ next: events => this.syncStatuses.set(events), error: error => this.error.set(failureMessage(error)) });
  }
  protected grouped(grade: string): CareerSkillResponse[] { return this.skills().filter(skill => (skill.grade || 'BASIC') === grade); }
}
