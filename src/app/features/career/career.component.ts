import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { catchError, forkJoin, of } from 'rxjs';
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
export class CareerView implements OnInit {
  private readonly api = inject(AotrApi);
  protected readonly skills = signal<CareerSkillResponse[]>([]);
  protected readonly descriptions = signal<Map<string, string>>(new Map());
  protected readonly selectedSkill = signal<string | null>(null);
  protected readonly currentSkill = computed(() => this.skills().find(skill => skill.id === this.selectedSkill()) ?? null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly jobCheck = signal<JobCheckResponse | null>(null);
  protected readonly salary = computed(() => this.jobCheck()?.lowestSalary ?? null);
  protected readonly organization = signal<'tier' | 'path'>('tier');
  protected readonly tiers: readonly LoadoutTier[] = [
    { grade: 'ARCHITECT', label: 'Architect', code: 'T4', cssClass: 't4' },
    { grade: 'ADVANCED', label: 'Advanced', code: 'T3', cssClass: 't3' },
    { grade: 'INTERMEDIATE', label: 'Intermediate', code: 'T2', cssClass: 't2' },
    { grade: 'BASIC', label: 'Basic', code: 'T1', cssClass: 't1' },
  ];
  ngOnInit(): void { this.load(); }
  protected load(): void {
    this.loading.set(true); this.error.set(''); this.skills.set([]); this.descriptions.set(new Map());
    this.selectedSkill.set(null); this.jobCheck.set(null);
    forkJoin({
      skills: this.api.verifiedSkills(),
      paths: this.api.paths(),
      subjects: this.api.subjects(),
      jobCheck: this.api.latestJobCheck().pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ skills, paths, subjects, jobCheck }) => {
        this.skills.set(skills.filter(skill => skill.verified && !skill.lockedBaseline));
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
