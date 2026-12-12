import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of, Subscription, switchMap } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { CareerSkillResponse, JobCheckResponse, PathResponse, SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { pathPercent } from '../../shared/learning-cards/learning-cards';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class Dashboard implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  private loadRequest?: Subscription;
  private rolesRequest?: Subscription;
  private salaryRequest?: Subscription;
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
  protected readonly displayPaths = computed(() => this.paths());
  protected readonly salary = computed(() => this.jobCheck()?.lowestSalary ?? null);
  protected readonly salaryCurrency = computed(() => this.salary()?.match(/\b(?:USD|EUR|GBP|CAD|AUD)\b/i)?.[0]?.toUpperCase() ?? null);

  ngOnInit(): void { this.load(); }
  ngOnDestroy(): void {
    this.loadRequest?.unsubscribe();
    this.rolesRequest?.unsubscribe();
    this.salaryRequest?.unsubscribe();
  }

  protected selectCurrency(event: Event): void {
    const selected = (event.target as HTMLSelectElement).value;
    if (!this.currencies.some(option => option === selected)) return;
    if (selected === this.currency()) return;
    this.salaryRequest?.unsubscribe();
    this.salaryBusy.set(false);
    this.salaryError.set('');
    this.salaryMessage.set('');
    this.currency.set(selected);
    this.calculatedSalary.set(null);
    this.calculatedCurrency.set('');
  }
  protected generateRoles(): void {
    if (this.rolesBusy()) return;
    this.rolesBusy.set(true); this.rolesError.set(''); this.rolesMessage.set('');
    this.rolesRequest = this.api.generateCareerRoles().subscribe({
      next: value => {
        if (typeof value === 'string') this.roles.set(value.trim() || null);
        else this.rolesError.set('The roles response was invalid.');
      },
      error: error => { this.rolesError.set(failureMessage(error)); this.rolesBusy.set(false); },
      complete: () => this.rolesBusy.set(false),
    });
  }
  protected calculateSalary(): void {
    if (this.salaryBusy()) return;
    const currency = this.currency();
    this.salaryBusy.set(true); this.salaryError.set(''); this.salaryMessage.set('');
    this.salaryRequest = this.api.calculateSalary(currency).subscribe({
      next: value => {
        if (this.currency() !== currency) return;
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
          this.salaryError.set('The salary response was invalid.');
          return;
        }
        this.calculatedSalary.set(value);
        this.calculatedCurrency.set(currency);
      },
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
    return new Set(owned.flatMap(subject => (subject.skills ?? []).map(skill => skill.name.toLowerCase()))).size;
  }
  protected subjectCount(path: PathResponse): number {
    return this.ownedSubjects(path).length;
  }
  protected pathProgress(path: PathResponse): number | null {
    return pathPercent(path, this.subjects(), this.sections());
  }
  private ownedSubjects(path: PathResponse): SubjectResponse[] {
    return this.subjects().filter(subject => subject.pathId === path.id && subject.pathPlacement !== 'OUTSIDE');
  }

  protected load(): void {
    this.loadRequest?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.paths.set([]);
    this.subjects.set([]);
    this.sections.set([]);
    this.skills.set([]);
    this.jobCheck.set(null);
    this.rolesRequest?.unsubscribe();
    this.salaryRequest?.unsubscribe();
    this.rolesBusy.set(false);
    this.salaryBusy.set(false);
    this.roles.set(null);
    this.calculatedSalary.set(null);
    this.calculatedCurrency.set('');
    this.rolesError.set('');
    this.salaryError.set('');
    this.rolesMessage.set('');
    this.salaryMessage.set('');
    this.loadRequest = forkJoin({
      paths: this.api.paths(),
      subjects: this.api.subjects(),
      skills: this.api.verifiedSkills(),
      preferences: this.api.preferences().pipe(catchError(() => of(null))),
      jobCheck: this.api.latestJobCheck().pipe(catchError(() => of(null))),
    }).pipe(switchMap(data => {
      const owned = data.subjects.filter(subject => subject.pathPlacement !== 'OUTSIDE');
      return forkJoin({ data: of(data), sections: owned.length
        ? forkJoin(owned.map(subject => this.api.sections(subject.id).pipe(catchError(() => of([] as SectionResponse[])))))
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