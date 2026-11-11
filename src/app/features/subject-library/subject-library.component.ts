import { Component, computed, effect, inject, OnInit, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { TerminalBreadcrumbService } from '../../core/terminal/terminal-breadcrumb.service';
import { PathResponse, SectionResponse, SubjectResponse, VerificationCapability } from '../../shared/models/api.models';
import { OperationView } from '../operation/operation.component';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-subject-library',
  standalone: true,
  imports: [RouterLink, OperationView],
  templateUrl: './subject-library.component.html'
})
export class SubjectLibraryView implements OnInit {
  private readonly api = inject(AotrApi);
  private readonly breadcrumb = inject(TerminalBreadcrumbService);
  private sectionRequest?: Subscription;
  private readonly sectionSubjectId = computed(() => this.selectedSubject()?.id ?? null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly paths = signal<PathResponse[]>([]);
  protected readonly subjects = signal<SubjectResponse[]>([]);
  protected readonly selectedPath = signal<PathResponse | null>(null);
  protected readonly selectedSubject = signal<SubjectResponse | null>(null);
  protected readonly sections = signal<SectionResponse[]>([]);
  protected readonly sectionLoading = signal(false);
  protected readonly sectionError = signal('');
  protected readonly sortedSubjects = computed(() => [...this.subjects()].sort((a, b) => this.compareSubjects(a, b)));
  protected readonly owned = computed(() => this.sortedSubjects().filter(subject => subject.pathId === this.selectedPath()?.id));
  protected readonly sortedSections = computed(() => [...this.sections()].sort((a, b) => this.compareSections(a, b)));

  constructor() {
    effect(onCleanup => {
      const id = this.sectionSubjectId();
      if (!id) return;
      untracked(() => this.loadSections(id));
      onCleanup(() => this.sectionRequest?.unsubscribe());
    });
    effect(() => {
      const path = this.selectedPath();
      const subject = this.selectedSubject();
      this.breadcrumb.setLibrary(path?.code ?? null, subject?.name ?? null);
    });
  }

  ngOnInit(): void { this.load(); }
  protected load(): void {
    this.loading.set(true); this.error.set('');
    forkJoin({ paths: this.api.paths(), subjects: this.api.subjects() }).subscribe({
      next: ({ paths, subjects }) => {
        this.paths.set(paths); this.subjects.set(subjects);
        const path = this.selectedPath();
        if (path) {
          const updated = paths.find(value => value.id === path.id) ?? null;
          if (updated !== path) this.selectedPath.set(updated);
        }
        const subject = this.selectedSubject();
        if (subject) {
          const updated = subjects.find(value => value.id === subject.id) ?? null;
          if (updated !== subject) this.selectedSubject.set(updated);
        }
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
      complete: () => this.loading.set(false),
    });
  }
  protected pathFor(subject: SubjectResponse): PathResponse | undefined { return this.paths().find(path => path.id === subject.pathId); }
  protected subjectCount(path: PathResponse): number { return this.sortedSubjects().filter(subject => subject.pathId === path.id).length; }
  protected selectPath(path: PathResponse): void { this.selectedSubject.set(null); this.selectedPath.set(path); }
  protected selectSubject(subject: SubjectResponse): void {
    const path = this.pathFor(subject);
    if (path) this.selectedPath.set(path);
    this.selectedSubject.set(subject);
  }
  protected clearSelectedSubject(): void { this.selectedSubject.set(null); }
  protected clearSelectedPath(): void { this.selectedSubject.set(null); this.selectedPath.set(null); }

  protected loadSections(id: string): void {
    this.sectionRequest?.unsubscribe();
    this.sections.set([]); this.sectionError.set(''); this.sectionLoading.set(true);
    this.sectionRequest = this.api.sections(id).subscribe({
      next: values => this.sections.set(values),
      error: error => { this.sectionError.set(failureMessage(error)); this.sectionLoading.set(false); },
      complete: () => this.sectionLoading.set(false),
    });
  }

  protected displayCapabilities(values?: VerificationCapability[] | null): string {
    return values?.length ? values.join(' · ') : '';
  }

  protected certificateSummary(values?: string[] | null): string {
    return values?.length ? values.join(' · ') : 'No certificate metadata yet.';
  }

  protected sectionTitle(section: SectionResponse): string {
    return section.sectionName?.trim() || section.skillName;
  }

  protected resourceUrls(section: SectionResponse): string[] { return section.resourceUrls ?? []; }

  protected loreState(subject: SubjectResponse): string {
    if (!subject.lore) return 'No lore metadata yet.';
    if (subject.loreUnlocked === true) return subject.lore;
    if (subject.loreUnlocked === false) return 'Lore locked by backend progression.';
    return 'Lore unlock state unavailable.';
  }

  private compareSubjects(a: SubjectResponse, b: SubjectResponse): number {
    const left = a.orderIndex;
    const right = b.orderIndex;
    if (this.hasOrder(left) && this.hasOrder(right) && left !== right) return left - right;
    if (this.hasOrder(left) && !this.hasOrder(right)) return -1;
    if (!this.hasOrder(left) && this.hasOrder(right)) return 1;
    return a.name.localeCompare(b.name);
  }

  private hasOrder(value: number | null | undefined): value is number { return typeof value === 'number' && Number.isFinite(value); }

  private compareSections(a: SectionResponse, b: SectionResponse): number {
    const left = a.orderIndex ?? a.sectionOrder;
    const right = b.orderIndex ?? b.sectionOrder;
    if (left !== right) return left - right;
    return this.sectionTitle(a).localeCompare(this.sectionTitle(b));
  }
}
