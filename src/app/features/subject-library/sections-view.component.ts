import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { SectionCards } from '../../shared/learning-cards/learning-cards.component';
import { SubjectVerificationView } from './subject-verification.component';
import { OperationView } from '../operation/operation.component';
import { failureMessage } from '../ui-state';
import { Section } from '../../shared/models/models';
import { toLearningPath } from '../../shared/learning-cards/learning-model-adapter';

@Component({
  selector: 'app-sections-view', standalone: true, imports: [RouterLink, SectionCards, SubjectVerificationView, OperationView],
  template: `
    <div class="rv-page">
      <header class="rv-page-head rv-page-head--card">
        <a class="rv-back" [routerLink]="['/subjects', code()]">Back to subjects</a>
        <h1>{{ subject()?.name || 'Subject' }} sections</h1>
        <p class="rv-text">Follow this subject's sections and review the evidence needed to progress.</p>
        <p class="workspace-copy workspace-copy--secondary">Select a section to continue learning, then complete the available verification steps.</p>
      </header>
      @if (loading()) { <p role="status">Loading sections...</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      @if (!loading() && !error()) {
        @if (!subject()) { <p role="alert">Subject not found.</p> }
        @if (subject()) {
           <app-section-cards [sections]="sections()" [learning]="learningSections()" [subject]="subject()" [pathCode]="code()" />
          @if (!learningSections().length) { <p>No sections available yet.</p> }
          @if (sections().length) {
            <app-subject-verification [subject]="subject()!" (updated)="updateVerification($event)" />
            <app-operation kind="subject" [subjectId]="subject()!.id" />
          }
        }
      }
    </div>
  `,
})
export class SectionsView implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  private readonly route = inject(ActivatedRoute);
  protected readonly code = signal('');
  private id = '';
  protected readonly subject = signal<SubjectResponse | null>(null);
  protected readonly sections = signal<SectionResponse[]>([]);
  protected learningSections(): Section[] {
    const current = this.subject();
    if (!current) return [];
    return toLearningPath({ id: current.pathId, code: this.code(), displayName: this.code() },
      [current], this.sections(), []).subjects[0].sections;
  }
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  private routeRequest?: Subscription;
  private request?: Subscription;
  private sectionRequest?: Subscription;
  ngOnInit(): void {
    this.routeRequest = this.route.paramMap.subscribe(params => {
      this.code.set(params.get('pathCode') ?? '');
      this.id = params.get('subjectId') ?? '';
      this.load();
    });
  }
  private load(): void {
    this.request?.unsubscribe();
    this.sectionRequest?.unsubscribe();
    this.subject.set(null);
    this.sections.set([]);
    this.error.set('');
    this.loading.set(true);
    if (!this.code() || !this.id) { this.loading.set(false); return; }
    this.request = forkJoin({ paths: this.api.paths(), subjects: this.api.subjects() }).subscribe({
      next: ({ paths, subjects }) => {
        const path = paths.find(item => item.code === this.code());
        this.subject.set(subjects.find(item => item.id === this.id && item.pathId === path?.id && item.pathPlacement !== 'OUTSIDE') ?? null);
        if (!this.subject()) { this.loading.set(false); return; }
        this.sectionRequest = this.api.sections(this.id).subscribe({
          next: values => {
            this.sections.set(values.filter(item => item.subjectId === this.id)
              .sort((a, b) => (a.orderIndex ?? a.sectionOrder) - (b.orderIndex ?? b.sectionOrder)));
            this.loading.set(false);
          },
          error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
        });
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
    });
  }
  ngOnDestroy(): void { this.routeRequest?.unsubscribe(); this.request?.unsubscribe(); this.sectionRequest?.unsubscribe(); }
  protected updateVerification(value: SubjectResponse): void {
    if (value.id !== this.subject()?.id) return;
    const existing = this.subject()!;
    this.subject.set({ ...existing, ...value, name: value.name || existing.name,
      description: value.description ?? existing.description, skills: value.skills ?? existing.skills,
      verification: value.verification ?? undefined,
      lore: value.verification?.loreUnlocked && value.verification.cleared && value.verification.audioPassed &&
        (value.verification.quizPassed || value.verification.bossFightPassed) ? value.lore ?? existing.lore : null });
  }
}