import { Component, computed, inject, OnDestroy, OnInit, signal, WritableSignal } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { catchError, forkJoin, of, Subscription, switchMap } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { CareerSkillResponse, JobCheckResponse, SkillTier } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

interface LoadoutTier {
  grade: SkillTier;
  label: string;
  code: string;
  cssClass: string;
}

@Component({
  selector: 'app-career-view',
  standalone: true,
  imports: [UpperCasePipe],
  templateUrl: './career.component.html',
  styleUrl: './career.component.css'
})
export class CareerView implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  private loadRequest?: Subscription;
  private rolesRequest?: Subscription;
  private salaryRequest?: Subscription;
  private readonly feedbackTimers: Partial<Record<'rolesCopy' | 'salaryCopy' | 'rolesSubmit' | 'salarySubmit', ReturnType<typeof setTimeout>>> = {};
  protected readonly rolesResponse = signal('');
  protected readonly salaryResponse = signal('');
  protected readonly rolesCopied = signal(false);
  protected readonly salaryCopied = signal(false);
  protected readonly rolesSaved = signal(false);
  protected readonly salarySaved = signal(false);
  protected readonly generatedRoles = signal<string | null>(null);
  protected readonly generatedSalary = signal<number | null>(null);
  protected readonly generatedCurrency = signal('');
  protected readonly currency = signal('USD');
  protected readonly currencies = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'] as const;
  protected readonly rolesBusy = signal(false);
  protected readonly salaryBusy = signal(false);
  protected readonly rolesError = signal('');
  protected readonly salaryError = signal('');
  protected readonly skills = signal<CareerSkillResponse[]>([]);
  protected readonly descriptions = signal<Map<string, string>>(new Map());
  protected readonly selectedSkill = signal<string | null>(null);
  protected readonly currentSkill = computed(() => this.skills().find(skill => skill.id === this.selectedSkill()) ?? null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly jobCheck = signal<JobCheckResponse | null>(null);
  protected readonly salary = computed(() => {
    const check = this.jobCheck();
    return check?.status === 'CHECKED' && !check.manualOverride && check.postingCount > 0 &&
      typeof check.sourceUrl === 'string' && /^https?:\/\//i.test(check.sourceUrl) &&
      typeof check.sourceDate === 'string' && !!check.sourceDate.trim() &&
      typeof check.lowestSalary === 'string' && !!check.lowestSalary.trim()
      ? check.lowestSalary : null;
  });
  protected readonly organization = signal<'tier' | 'path'>('tier');
  protected readonly tiers: readonly LoadoutTier[] = [
    { grade: 'ARCHITECT', label: 'Architect', code: 'T4', cssClass: 't4' },
    { grade: 'ADVANCED', label: 'Advanced', code: 'T3', cssClass: 't3' },
    { grade: 'INTERMEDIATE', label: 'Intermediate', code: 'T2', cssClass: 't2' },
    { grade: 'BASIC', label: 'Basic', code: 'T1', cssClass: 't1' },
  ];
  ngOnInit(): void { this.load(); }
  ngOnDestroy(): void {
    this.loadRequest?.unsubscribe();
    this.rolesRequest?.unsubscribe();
    this.salaryRequest?.unsubscribe();
    for (const timer of Object.values(this.feedbackTimers)) clearTimeout(timer);
  }
  protected generateRoles(): void {
    if (this.rolesBusy()) return;
    this.rolesBusy.set(true);
    this.rolesError.set('');
    this.rolesRequest = this.api.generateCareerRoles().subscribe({
      next: value => {
        if (typeof value === 'string') this.generatedRoles.set(value.trim() || null);
        else this.rolesError.set('The roles response was invalid.');
      },
      error: error => { this.rolesError.set(failureMessage(error)); this.rolesBusy.set(false); },
      complete: () => this.rolesBusy.set(false),
    });
  }
  protected selectCurrency(event: Event): void {
    const selected = (event.target as HTMLSelectElement).value;
    if (!this.currencies.some(option => option === selected) || selected === this.currency()) return;
    this.salaryRequest?.unsubscribe();
    this.salaryBusy.set(false);
    this.salaryError.set('');
    this.generatedSalary.set(null);
    this.generatedCurrency.set('');
    this.currency.set(selected);
  }
  protected generateSalary(): void {
    if (this.salaryBusy()) return;
    const currency = this.currency();
    this.salaryBusy.set(true);
    this.salaryError.set('');
    this.salaryRequest = this.api.calculateSalary(currency).subscribe({
      next: value => {
        if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
          this.generatedSalary.set(value);
          this.generatedCurrency.set(currency);
        } else this.salaryError.set('The salary response was invalid.');
      },
      error: error => { this.salaryError.set(failureMessage(error)); this.salaryBusy.set(false); },
      complete: () => this.salaryBusy.set(false),
    });
  }
  protected async copyPrompt(kind: 'roles' | 'salary'): Promise<void> {
    const skills = this.skills().map(skill => skill.skillName).join(', ') || 'none yet';
    const prompt = kind === 'roles'
      ? `Suggest career roles for a learner with these verified skills: ${skills}. Explain the requirements for each role; do not claim eligibility without evidence.`
      : `Estimate a minimum possible salary for a learner with these verified skills: ${skills}. Cite current job postings and their currency; do not invent a source or currency conversion.`;
    try {
      await navigator.clipboard.writeText(prompt);
      this.showTemporaryFeedback(this[kind === 'roles' ? 'rolesCopied' : 'salaryCopied'], kind === 'roles' ? 'rolesCopy' : 'salaryCopy');
    } catch {
      // Do not claim the prompt was copied when clipboard access is unavailable.
    }
  }
  protected submitRoles(): void {
    if (!this.rolesResponse().trim()) return;
    this.rolesResponse.set('');
    this.showTemporaryFeedback(this.rolesSaved, 'rolesSubmit');
  }
  protected submitSalary(): void {
    if (!this.salaryResponse().trim()) return;
    this.salaryResponse.set('');
    this.showTemporaryFeedback(this.salarySaved, 'salarySubmit');
  }
  private showTemporaryFeedback(state: WritableSignal<boolean>, key: 'rolesCopy' | 'salaryCopy' | 'rolesSubmit' | 'salarySubmit'): void {
    clearTimeout(this.feedbackTimers[key]);
    state.set(true);
    this.feedbackTimers[key] = setTimeout(() => state.set(false), 2000);
  }
  protected load(): void {
    this.loadRequest?.unsubscribe();
    this.rolesRequest?.unsubscribe();
    this.salaryRequest?.unsubscribe();
    this.rolesBusy.set(false); this.salaryBusy.set(false);
    this.rolesError.set(''); this.salaryError.set('');
    this.generatedRoles.set(null); this.generatedSalary.set(null); this.generatedCurrency.set('');
    this.loading.set(true); this.error.set(''); this.skills.set([]); this.descriptions.set(new Map());
    this.selectedSkill.set(null); this.jobCheck.set(null);
    this.loadRequest = this.api.verifiedSkills().pipe(switchMap(skills => {
      if (!Array.isArray(skills)) throw new Error('Invalid skills response');
      this.skills.set(skills.filter(skill => skill.verified === true && skill.lockedBaseline === false));
      return forkJoin({
        curriculum: forkJoin({ paths: this.api.paths(), subjects: this.api.subjects() })
          .pipe(catchError(() => of(null))),
        jobCheck: this.api.latestJobCheck().pipe(catchError(() => of(null))),
      });
    })).subscribe({
      next: ({ curriculum, jobCheck }) => {
        if (curriculum) {
          const { paths, subjects } = curriculum;
          const pathCodes = new Map(paths.map(path => [path.id, path.code]));
          const descriptions = new Map<string, string>();
          for (const subject of subjects.filter(subject => subject.pathPlacement !== 'OUTSIDE')) {
            const path = pathCodes.get(subject.pathId);
            if (!path) continue;
            for (const skill of subject.skills ?? []) {
              const key = this.skillKey(path, skill.name);
              if (skill.description?.trim()) descriptions.set(key, skill.description);
            }
          }
          this.descriptions.set(descriptions);
        }
        this.jobCheck.set(jobCheck);
        this.loading.set(false);
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
    });
  }
  protected grouped(grade: SkillTier): CareerSkillResponse[] { return this.skills().filter(skill => (skill.grade || 'BASIC') === grade); }
  protected description(skill: CareerSkillResponse): string {
    return this.descriptions().get(this.skillKey(skill.path, skill.skillName)) || 'Skill description not available from the curriculum API.';
  }
  private skillKey(path: string, name: string): string { return `${path}:${name.toLowerCase()}`; }
}
