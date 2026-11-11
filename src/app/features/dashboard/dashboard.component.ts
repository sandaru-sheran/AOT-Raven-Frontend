import { Component, inject, OnInit, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { RouterLink } from '@angular/router';
import { AotrApi } from '../../core/api/aotr-api';
import { CareerSkillResponse, EncounterResponse, PathResponse, SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';
import { calculateWeightedProgress } from '../../core/curriculum/progress-weight.util';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard.component.html'
})
export class Dashboard implements OnInit {
  private readonly api = inject(AotrApi);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly paths = signal<PathResponse[]>([]);
  protected readonly subjects = signal<SubjectResponse[]>([]);
  protected readonly skills = signal<CareerSkillResponse[]>([]);
  protected readonly encounters = signal<EncounterResponse[]>([]);
  protected readonly sections = signal<SectionResponse[]>([]);
  protected progress() { return calculateWeightedProgress(this.sections()); }
  protected progressBar(): string {
    const p = Math.round(this.progress().percent / 5);
    return '█'.repeat(p) + '░'.repeat(50 - p);
  }

  // Expand/collapse state for each card section
  protected readonly systemOverviewExpanded = signal(true);
  protected readonly pathMatrixExpanded = signal(true);
  protected readonly evidenceQueueExpanded = signal(true);

  ngOnInit(): void { this.load(); }
  protected count(path: PathResponse): number { return this.skills().filter(skill => skill.path === path.code && skill.verified && !skill.lockedBaseline).length; }
  protected pathIndex(index: number): string { return String(index + 1).padStart(2, '0'); }
  protected toggle(ref: ReturnType<typeof signal<boolean>>): void { ref.update(v => !v); }
  protected load(): void {
    this.loading.set(true); this.error.set('');
    // Each endpoint is independent; failed reads never turn into zero progress claims.
    let pending = 4;
    const done = () => { if (--pending === 0) this.loading.set(false); };
    this.api.paths().subscribe({ next: value => this.paths.set(value), error: error => { this.error.set(failureMessage(error)); done(); }, complete: done });
    this.api.subjects().subscribe({ next: value => {
      this.subjects.set(value);
      if (!value.length) { this.sections.set([]); done(); return; }
      forkJoin(value.map(subject => this.api.sections(subject.id))).subscribe({
        next: groups => this.sections.set(groups.flat()),
        error: error => { this.error.set(failureMessage(error)); done(); },
        complete: done,
      });
    }, error: error => { this.error.set(failureMessage(error)); done(); }});
    this.api.verifiedSkills().subscribe({ next: value => this.skills.set(value.filter(skill => skill.verified && !skill.lockedBaseline)), error: error => { this.error.set(failureMessage(error)); done(); }, complete: done });
    this.api.dueEncounters().subscribe({ next: value => this.encounters.set(value), error: error => { this.error.set(failureMessage(error)); done(); }, complete: done });
  }
}
