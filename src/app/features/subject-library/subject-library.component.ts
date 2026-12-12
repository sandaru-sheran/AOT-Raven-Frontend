import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { PathResponse, SectionResponse, SubjectResponse } from '../../shared/models/api.models';
import { LearningCards } from '../../shared/learning-cards/learning-cards.component';
import { CareerSkillResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';
import { LearningPath } from '../../shared/models/models';
import { toLearningPath } from '../../shared/learning-cards/learning-model-adapter';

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
  protected readonly sectionError = signal('');
  protected displayPaths(): PathResponse[] {
    return this.paths();
  }
  protected learningPaths(): LearningPath[] {
    return this.paths().map(path =>
      toLearningPath(path, this.subjects(), this.pathSections(), this.verifiedSkills())
    );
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
    this.sectionError.set('');
    this.loading.set(true);
    this.error.set('');
    let sectionsPending = 0;
    let sectionsDone = 0;
    const onSectionsComplete = () => {
      sectionsDone++;
      if (sectionsDone === sectionsPending) {
        this.loading.set(false);
      }
    };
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
          sectionsPending = loadedSubjects.length;
          const allSections: SectionResponse[] = [];
          const sectionRequests = new Subscription();
          this.pathSectionRequest = sectionRequests;
          loadedSubjects.forEach(subject => {
            sectionRequests.add(this.api.sections(subject.id).subscribe({
              next: sections => {
                allSections.push(...sections);
                this.pathSections.set([...allSections]);
                onSectionsComplete();
              },
              error: () => {
                this.sectionError.set(`Failed to load sections for ${subject.name || subject.id}`);
                onSectionsComplete();
              },
            }));
          });
        } else {
          this.loading.set(false);
        }
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
    });
  }
  protected outside(): SubjectResponse[] { return this.subjects().filter(subject => subject.pathPlacement === 'OUTSIDE'); }
  protected pathFor(subject: SubjectResponse): PathResponse | undefined { return this.paths().find(path => path.id === subject.pathId); }
}
