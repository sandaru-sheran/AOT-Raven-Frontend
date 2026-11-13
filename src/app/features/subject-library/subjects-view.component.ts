import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { PathResponse, SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { SubjectCard } from '../../shared/learning-cards/learning-cards.component';
import { previewPaths, previewSubjects } from '../../shared/learning-cards/learning-mock-data';
import { failureMessage } from '../ui-state';
import { Subject } from '../../shared/models/models';
import { toLearningPath } from '../../shared/learning-cards/learning-model-adapter';
import { mockSubjects } from '../../shared/learning-cards/learning-mock-data';

@Component({
  selector: 'app-subjects-view', standalone: true, imports: [RouterLink, SubjectCard],
  template: `
    <div class="rv-page">
      <header class="rv-page-head rv-page-head--card">
        <a class="rv-back" routerLink="/subjects">Back to Path Library</a>
        <h1>{{ path()?.displayName || code }} subjects</h1>
        <p class="rv-text">Explore the subjects in this learning path and follow your progress.</p>
        <p class="workspace-copy workspace-copy--secondary">Select a subject to view its sections and verification steps.</p>
      </header>
      @if (loading()) { <p role="status">Loading subjects...</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      @if (!loading() && !error()) {
        @if (!path()) { <p role="alert">Path not found.</p> }
        <div class="rv-card-grid">
           @for (subject of displaySubjects(); track subject.id) {
              <app-subject-card [subject]="subject" [learning]="learningSubjects()[$index]" [pathCode]="code" [sections]="forSubject(subject.id)" />
          } @empty { <p>No subjects available yet.</p> }
        </div>
      }
    </div>
  `,
})
export class SubjectsView implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  private readonly route = inject(ActivatedRoute);
  readonly code = this.route.snapshot.paramMap.get('pathCode') || '';
  protected readonly path = signal<PathResponse | null>(null);
  protected readonly subjects = signal<SubjectResponse[]>([]);
  protected readonly sections = signal<SectionResponse[]>([]);
  // Typed display data for subjects whose API payload has no curriculum metadata yet.
  protected readonly mockData: Subject[] = mockSubjects;
  protected displaySubjects(): SubjectResponse[] {
    if (this.subjects().length) return this.subjects();
    return this.path()?.code.toUpperCase() === 'AI' ? previewSubjects.map(subject => ({ ...subject,
      pathId: this.path()!.id })) : [];
  }
  protected learningSubjects(): Subject[] {
    if (!this.path()) return [];
    const actual = toLearningPath(this.path()!, this.displaySubjects(), this.sections(), []).subjects;
    return actual.map(subject => {
      if (subject.skillIds.length && subject.sections.length && this.sections().length) return subject;
      const preview = this.mockData.find(item => item.name.toLowerCase() === subject.name.toLowerCase())
        ?? (this.displaySubjects().length === 1 ? this.mockData[0] : undefined);
      return preview && this.code.toUpperCase() === 'AI' ? { ...preview, id: subject.id, name: subject.name,
        description: subject.description || preview.description, weight: subject.weight || preview.weight } : subject;
    });
  }
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  private request?: Subscription;
  private sectionRequest?: Subscription;
  ngOnInit(): void {
    this.request = forkJoin({ paths: this.api.paths(), subjects: this.api.subjects() }).subscribe({
      next: ({ paths, subjects }) => {
        this.path.set((paths.length ? paths : previewPaths).find(path => path.code === this.code) ?? null);
        this.subjects.set(subjects.filter(subject =>
          subject.pathId === this.path()?.id && subject.pathPlacement !== 'OUTSIDE')
          .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)));
        if (this.subjects().length) this.sectionRequest = forkJoin(this.subjects().map(subject => this.api.sections(subject.id)))
          .subscribe({ next: groups => this.sections.set(groups.flat()), error: () => this.sections.set([]) });
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
      complete: () => this.loading.set(false),
    });
  }
  ngOnDestroy(): void { this.request?.unsubscribe(); this.sectionRequest?.unsubscribe(); }
  protected forSubject(id: string): SectionResponse[] { return this.sections().filter(section => section.subjectId === id); }
}