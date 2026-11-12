import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { PathResponse, SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { LearningCards } from '../../shared/learning-cards/learning-cards.component';
import { previewPaths } from '../../shared/learning-cards/learning-mock-data';
import { CareerSkillResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';
import { LearningPath } from '../../shared/models/models';
import { toLearningPath } from '../../shared/learning-cards/learning-model-adapter';
import { mockLearningPaths } from '../../shared/learning-cards/learning-mock-data';

@Component({
  selector: 'app-subject-library',
  standalone: true,
  imports: [RouterLink, LearningCards],
  templateUrl: './subject-library.component.html'
})
export class SubjectLibraryView implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  private libraryRequest?: Subscription;
  private skillRequest?: Subscription;
  private pathSectionRequest?: Subscription;
  protected readonly verifiedSkills = signal<CareerSkillResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly paths = signal<PathResponse[]>([]);
  protected readonly subjects = signal<SubjectResponse[]>([]);
  protected readonly pathSections = signal<SectionResponse[]>([]);
  // Visual curriculum preview; real verification and clearance remain server-owned.
  protected readonly mockPaths: LearningPath[] = mockLearningPaths;
  protected displayPaths(): PathResponse[] {
    return this.paths().length ? this.paths() : this.subjects().length ? [] : previewPaths;
  }
  protected learningPaths(): LearningPath[] {
    return this.displayPaths().map(path => {
      const actual = toLearningPath(path, this.subjects(), this.pathSections(), this.verifiedSkills());
      const preview = this.mockPaths.find(item => item.name.toLowerCase() === path.code.toLowerCase());
      const missingCurriculum = (!this.subjects().length && !this.paths().length) || actual.subjects.some(subject =>
        subject.name.toLowerCase() === path.code.toLowerCase());
      return preview && missingCurriculum && !actual.subjects.some(subject => subject.sections.length && subject.skillIds.length)
        ? { ...preview, id: path.id, name: path.displayName, description: path.description || preview.description,
            subjects: preview.subjects.map(subject => ({ ...subject,
              id: actual.subjects.find(item => item.name.toLowerCase() === subject.name.toLowerCase())?.id
                ?? (actual.subjects.length === 1 && preview.subjects.length > 1 && subject === preview.subjects[0]
                  ? actual.subjects[0].id : subject.id) })) }
        : actual;
    });
  }

  ngOnInit(): void { this.load(); }
  ngOnDestroy(): void {
    this.libraryRequest?.unsubscribe(); this.skillRequest?.unsubscribe(); this.pathSectionRequest?.unsubscribe();
  }
  protected load(): void {
    this.libraryRequest?.unsubscribe();
    this.skillRequest?.unsubscribe();
    this.pathSectionRequest?.unsubscribe();
    this.pathSections.set([]);
    this.loading.set(true); this.error.set('');
    this.skillRequest = this.api.verifiedSkills().subscribe({
      next: values => this.verifiedSkills.set(values.filter(value => value.verified && !value.lockedBaseline)),
      error: () => this.verifiedSkills.set([]),
    });
    this.libraryRequest = forkJoin({ paths: this.api.paths(), subjects: this.api.subjects() }).subscribe({
      next: ({ paths, subjects }) => {
        this.paths.set(paths);
        this.subjects.set(subjects);
        const loadedSubjects = this.subjects();
        if (paths.length && loadedSubjects.length) {
          this.pathSectionRequest = forkJoin(loadedSubjects.map(subject => this.api.sections(subject.id))).subscribe({
            next: groups => this.pathSections.set(groups.flat()),
            error: () => this.pathSections.set([]),
          });
        }
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
      complete: () => this.loading.set(false),
    });
  }
  protected outside(): SubjectResponse[] { return this.subjects().filter(subject => subject.pathPlacement === 'OUTSIDE'); }
  protected pathFor(subject: SubjectResponse): PathResponse | undefined { return this.paths().find(path => path.id === subject.pathId); }
}
