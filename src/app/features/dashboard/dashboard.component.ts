import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of, switchMap } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { CareerSkillResponse, JobCheckResponse, PathResponse, PreferencesResponse, SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { pathPercent } from '../../shared/learning-cards/learning-cards';
import { previewPaths, previewSubjects } from '../../shared/learning-cards/learning-mock-data';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class Dashboard implements OnInit {
  private readonly api = inject(AotrApi);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly paths = signal<PathResponse[]>([]);
  protected readonly subjects = signal<SubjectResponse[]>([]);
  protected readonly sections = signal<SectionResponse[]>([]);
  protected readonly skills = signal<CareerSkillResponse[]>([]);
  protected readonly jobCheck = signal<JobCheckResponse | null>(null);
  protected readonly currency = signal('USD');
  protected readonly currencies = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'] as const;
  protected readonly roles = signal<string | null>(null);
  protected readonly calculatedSalary = signal<number | null>(null);
  protected readonly calculatedCurrency = signal('');
  protected readonly rolesBusy = signal(false);
  protected readonly salaryBusy = signal(false);
  protected readonly rolesError = signal('');
  protected readonly salaryError = signal('');
  protected readonly rolesMessage = signal('');
  protected readonly salaryMessage = signal('');
  protected readonly topSkills = computed(() => [...this.skills()]
    .filter(skill => skill.verified && !skill.lockedBaseline)
    .sort((a, b) => (b.verifiedAt ?? '').localeCompare(a.verifiedAt ?? ''))
    .slice(0, 5));
  protected readonly displayPaths = computed(() => this.paths().length ? this.paths() : this.subjects().length ? [] : previewPaths);
  protected readonly salary = computed(() => this.jobCheck()?.lowestSalary ?? null);
  protected readonly salaryCurrency = computed(() => this.salary()?.match(/\b(?:USD|EUR|GBP|CAD|AUD)\b/i)?.[0]?.toUpperCase() ?? null);

  ngOnInit(): void { this.load(); }

  protected selectCurrency(event: Event): void {
    this.currency.set((event.target as HTMLSelectElement).value);
    this.calculatedSalary.set(null);
  }
  protected generateRoles(): void {
    if (this.rolesBusy()) return;
    this.rolesBusy.set(true); this.rolesError.set(''); this.rolesMessage.set('');
    this.api.generateCareerRoles().subscribe({
      next: value => this.roles.set(value),
      error: error => { this.rolesError.set(failureMessage(error)); this.rolesBusy.set(false); },
      complete: () => this.rolesBusy.set(false),
    });
  }
  protected calculateSalary(): void {
    if (this.salaryBusy()) return;
    const currency = this.currency();
    this.salaryBusy.set(true); this.salaryError.set(''); this.salaryMessage.set('');
    this.api.calculateSalary(currency).subscribe({
      next: value => { this.calculatedSalary.set(value); this.calculatedCurrency.set(currency); },
      error: error => { this.salaryError.set(failureMessage(error)); this.salaryBusy.set(false); },
      complete: () => this.salaryBusy.set(false),
    });
  }
  protected async copyPrompt(kind: 'roles' | 'salary'): Promise<void> {
    const skills = this.skills().filter(skill => skill.verified && !skill.lockedBaseline).map(skill => skill.skillName);
    const prompt = kind === 'roles'
      ? `Suggest career roles for a learner with these verified skills: ${skills.join(', ') || 'none yet'}. Explain the requirements for each role; do not claim eligibility without evidence.`
      : `Estimate a minimum possible salary in ${this.currency()} for a learner with these verified skills: ${skills.join(', ') || 'none yet'}. Cite current job postings and their currency; do not invent a source or currency conversion.`;
    const message = kind === 'roles' ? this.rolesMessage : this.salaryMessage;
    const error = kind === 'roles' ? this.rolesError : this.salaryError;
    message.set(''); error.set('');
    try { await navigator.clipboard.writeText(prompt); message.set('Prompt copied to clipboard.'); }
    catch { error.set('Clipboard access is unavailable.'); }
  }
  protected skillCount(path: PathResponse): number {
    const owned = this.ownedSubjects(path);
    return owned.length ? new Set(owned.flatMap(subject => (subject.skills ?? []).map(skill => skill.name.toLowerCase()))).size
      : this.isPreview(path) ? new Set(previewSubjects.flatMap(subject => (subject.skills ?? []).map(skill => skill.name.toLowerCase()))).size : 0;
  }
  protected subjectCount(path: PathResponse): number {
    const owned = this.ownedSubjects(path);
    return owned.length ? owned.length : this.isPreview(path) ? previewSubjects.length : 0;
  }
  protected pathProgress(path: PathResponse): number | null {
    return this.isPreview(path) ? null : pathPercent(path, this.subjects(), this.sections());
  }
  private isPreview(path: PathResponse): boolean {
    return this.paths().length === 0 && path.id === previewPaths[0]?.id;
  }
  private ownedSubjects(path: PathResponse): SubjectResponse[] {
    return this.subjects().filter(subject => subject.pathId === path.id && subject.pathPlacement !== 'OUTSIDE');
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      paths: this.api.paths(),
      subjects: this.api.subjects(),
      skills: this.api.verifiedSkills(),
      preferences: this.api.preferences().pipe(catchError(() => of(null))),
      jobCheck: this.api.latestJobCheck().pipe(catchError(() => of(null))),
    }).pipe(switchMap(data => {
      const owned = data.subjects.filter(subject => subject.pathPlacement !== 'OUTSIDE');
      return forkJoin({ data: of(data), sections: owned.length
        ? forkJoin(owned.map(subject => this.api.sections(subject.id))).pipe(catchError(() => of([] as SectionResponse[][])))
        : of([] as SectionResponse[][]) });
    })).subscribe({
      next: ({ data, sections }) => {
        this.paths.set(data.paths);
        this.subjects.set(data.subjects);
        this.skills.set(data.skills);
        this.sections.set(sections.flat());
        this.jobCheck.set(data.jobCheck);
        const preferred = data.preferences?.currency?.toUpperCase();
        this.currency.set(this.currencies.find(option => option === preferred) ?? 'USD');
        this.loading.set(false);
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
    });
  }
}