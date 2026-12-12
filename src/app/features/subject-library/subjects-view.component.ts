import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { PathResponse, SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { SubjectCard } from '../../shared/learning-cards/learning-cards.component';
import { failureMessage } from '../ui-state';
import { Subject } from '../../shared/models/models';
import { toLearningPath } from '../../shared/learning-cards/learning-model-adapter';

@Component({
  selector: 'app-subjects-view', standalone: true, imports: [RouterLink, SubjectCard],
  template: `
    <div class="rv-page">
      <header class="rv-page-head rv-page-head--card">
        <a class="rv-back" routerLink="/subjects">Back to Path Library</a>
        <h1>{{ path()?.displayName || code() }} subjects</h1>
        <p class="rv-text">Explore the subjects in this learning path and follow your progress.</p>
        <p class="workspace-copy workspace-copy--secondary">Select a subject to view its sections and verification steps.</p>
      </header>
      @if (loading()) { <p role="status">Loading subjects...</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      @if (sectionError()) { <p role="alert" class="error">{{ sectionError() }}</p> }
      @if (!loading() && !error()) {
        @if (!path()) { <p role="alert">Path not found.</p> }
        @if (path()) {
          <div class="rv-card-grid">
             @for (subject of subjects(); track subject.id) {
                <app-subject-card [subject]="subject" [learning]="learningSubjects()[$index]" [pathCode]="code()" [sections]="forSubject(subject.id)" [accessible]="accessible($index)" />
            } @empty { <p>No subjects available yet.</p> }
          </div>
        }
      }
    </div>
  `,
})
export class SubjectsView implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  private readonly route = inject(ActivatedRoute);
  protected readonly code = signal('');
  protected readonly path = signal<PathResponse | null>(null);
  protected readonly subjects = signal<SubjectResponse[]>([]);
  protected readonly sections = signal<SectionResponse[]>([]);
  protected learningSubjects(): Subject[] {
    if (!this.path()) return [];
    return toLearningPath(this.path()!, this.subjects(), this.sections(), []).subjects;
  }
  protected accessible(index: number): boolean {
    const subject = this.subjects()[index];
    if (subject.verification?.unlocked === false) return false;
    if (index === 0) return true;
    const previous = this.subjects()[index - 1];
    return previous.nextUnlocked === true || previous.verification?.cleared === true;
  }
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly sectionError = signal('');
  private routeRequest?: Subscription;
  private request?: Subscription;
  private sectionRequest?: Subscription;
  ngOnInit(): void {
    this.routeRequest = this.route.paramMap.subscribe(params => {
      this.code.set(params.get('pathCode') ?? '');
      this.load();
    });
  }
  private load(): void {
    this.request?.unsubscribe();
    this.sectionRequest?.unsubscribe();
    this.path.set(null);
    this.subjects.set([]);
    this.sections.set([]);
    this.error.set('');
    this.sectionError.set('');
    this.loading.set(true);
    if (!this.code()) { this.loading.set(false); return; }
    this.request = forkJoin({ paths: this.api.paths(), subjects: this.api.subjects() }).subscribe({
      next: ({ paths, subjects }) => {
        const path = paths.find(path => path.code === this.code()) ?? null;
        this.path.set(path);
        if (!path) { this.loading.set(false); return; }
        const owned = subjects.filter(subject =>
          subject.pathId === path.id && subject.pathPlacement !== 'OUTSIDE')
          .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
        this.subjects.set(owned);
        if (!owned.length) { this.loading.set(false); return; }
        const requests = new Subscription();
        this.sectionRequest = requests;
        let pending = owned.length;
        for (const subject of owned) {
          requests.add(this.api.sections(subject.id).subscribe({
            next: sections => {
              this.sections.update(current => [...current, ...sections]);
              if (--pending === 0) this.loading.set(false);
            },
            error: () => {
              this.sectionError.update(current => [current, `Failed to load sections for ${subject.name || subject.id}`]
                .filter(Boolean).join(' '));
              if (--pending === 0) this.loading.set(false);
            },
          }));
        }
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
    });
  }
  ngOnDestroy(): void { this.routeRequest?.unsubscribe(); this.request?.unsubscribe(); this.sectionRequest?.unsubscribe(); }
  protected forSubject(id: string): SectionResponse[] { return this.sections().filter(section => section.subjectId === id); }
}