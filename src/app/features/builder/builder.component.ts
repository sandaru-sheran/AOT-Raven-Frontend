import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { switchMap } from 'rxjs';
import { ApiFailure } from '../../core/api/api-error';
import { AotrApi } from '../../core/api/aotr-api';
import {
  BuilderSectionRequest, BuilderSubjectRequest, PathRequest, VerificationCapability,
} from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

type DraftKind = 'path' | 'subject' | 'section';

@Component({
  selector: 'app-builder-view',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './builder.component.html'
})
export class BuilderView {
  private readonly api = inject(AotrApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly allCapabilities: VerificationCapability[] = [
    'SOURCE_PACK', 'LAB', 'QUIZ', 'BOSS_FIGHT', 'AUDIO_TRANSCRIPT', 'GITHUB_PROOF',
    'SEMI_FINAL', 'CERTIFICATE_METADATA', 'LORE_UNLOCK',
  ];
  protected readonly activePanel = signal<DraftKind | null>(null);

  protected panelOpen(panel: DraftKind): boolean { return this.activePanel() === panel; }
  protected togglePanel(panel: DraftKind): void {
    this.activePanel.update(current => current === panel ? null : panel);
  }

  protected path: PathRequest = {
    code: '', displayName: '', description: '', relatedCertificates: [], domain: 'IT', capabilities: [],
  };
  protected subject: BuilderSubjectRequest = {
    name: '', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE',
    description: '', weight: 1, skills: [], quizPrompt: '', bossFightPrompt: '', lore: '',
    relatedCertificates: [], orderIndex: 0, capabilities: [],
  };
  protected section: BuilderSectionRequest = {
    sectionOrder: 1, skillKey: '', skillName: '', sectionName: '', resourceUrls: [], optionalSkill: null,
    orderIndex: 0, verificationCapabilities: [], labRequired: false, githubProofRequired: false,
  };

  protected pathCertificates = '';
  protected subjectCertificates = '';
  protected resourceUrls = '';
  protected subjectPathCode = '';
  protected sectionSubjectId = '';
  protected readonly status = signal('');
  protected readonly error = signal('');
  protected readonly loadingAction = signal('');

  protected validUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password;
    } catch { return false; }
  }

  protected pathValid(): boolean { return !!this.path.code.trim() && !!this.path.displayName.trim(); }
  protected subjectValid(): boolean {
    return !!this.subjectPathCode.trim() && !!this.subject.name.trim() &&
      this.subjectNumbersValid() && this.skillsValid();
  }
  protected sectionValid(): boolean {
    return !!this.sectionSubjectId.trim() && !!this.section.sectionName.trim() &&
      !!this.section.skillKey.trim() && !!this.section.skillName.trim() &&
      this.sectionNumbersValid() && this.urlsValid();
  }

  protected capabilitySelected(target: 'path' | 'subject' | 'section', capability: VerificationCapability): boolean {
    return this.capabilityList(target).includes(capability);
  }

  protected toggleCapability(target: 'path' | 'subject' | 'section', capability: VerificationCapability, checked: boolean): void {
    const values = new Set(this.capabilityList(target));
    if (checked) values.add(capability);
    else values.delete(capability);
    const next = [...values];
    if (target === 'path') this.path.capabilities = next;
    if (target === 'subject') this.subject.capabilities = next;
    if (target === 'section') {
      this.section.verificationCapabilities = next;
    }
  }

  protected addSkill(): void { this.subject.skills.push({ name: '', tier: 'BASIC', description: '' }); }
  protected removeSkill(index: number): void { this.subject.skills.splice(index, 1); }
  protected skillsValid(): boolean { return this.subject.skills.every(skill => typeof skill.name === 'string' && !!skill.name.trim()); }
  protected subjectNumbersValid(): boolean {
    return Number.isFinite(this.subject.weight) && this.subject.weight >= 1 &&
      Number.isInteger(this.subject.orderIndex) && this.subject.orderIndex >= 0 &&
      (this.subject.studyHours === null || Number.isInteger(this.subject.studyHours) && this.subject.studyHours >= 0 && this.subject.studyHours <= 10000);
  }
  protected sectionNumbersValid(): boolean {
    return Number.isInteger(this.section.sectionOrder) && this.section.sectionOrder >= 1 &&
      Number.isInteger(this.section.orderIndex) && this.section.orderIndex >= 0;
  }
  protected urlsValid(): boolean {
    return this.lines(this.resourceUrls).every(value => {
      return this.validUrl(value);
    });
  }

  protected savePath(): void {
    if (this.loadingAction() || !this.pathValid()) return;
    this.error.set(''); this.status.set(''); this.loadingAction.set('path');
    // TODO: Connect to backend API when the documented structured Path import endpoint is deployed.
    this.api.importPath({
      ...this.path,
      code: this.path.code.trim(),
      displayName: this.path.displayName.trim(),
      description: this.path.description.trim(),
      relatedCertificates: this.lines(this.pathCertificates),
      capabilities: [...(this.path.capabilities ?? [])],
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.status.set('Path record saved.'),
      error: error => { this.error.set(failureMessage(error)); this.loadingAction.set(''); },
      complete: () => this.loadingAction.set(''),
    });
  }

  protected saveSubject(): void {
    if (this.loadingAction() || !this.subjectValid()) return;
    this.error.set(''); this.status.set(''); this.loadingAction.set('subject');
    const pathCode = this.subjectPathCode.trim();
    const payload = this.subjectPayload();
    // TODO: Connect to backend API when the documented structured Subject import endpoint is deployed.
    this.api.paths().pipe(
      switchMap(paths => {
        if (!Array.isArray(paths)) throw new ApiFailure('server', 'Path lookup returned an invalid response.', 0, null, null);
        const path = paths.find(item => item?.code === pathCode);
        if (!path?.id) throw new ApiFailure('missing', `Path "${pathCode}" was not found. No record was created.`, 404, null, null);
        return this.api.importSubjects(path.id, [payload]);
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => this.status.set('Subject record saved.'),
      error: error => { this.error.set(failureMessage(error)); this.loadingAction.set(''); },
      complete: () => this.loadingAction.set(''),
    });
  }

  protected saveSection(): void {
    if (this.loadingAction() || !this.sectionValid()) return;
    this.error.set(''); this.status.set(''); this.loadingAction.set('section');
    // TODO: Connect to backend API when the documented structured Section import endpoint is deployed.
    this.api.importSections(this.sectionSubjectId.trim(), [this.sectionPayload()])
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.status.set('Section record saved.'),
      error: error => { this.error.set(failureMessage(error)); this.loadingAction.set(''); },
      complete: () => this.loadingAction.set(''),
    });
  }

  private subjectPayload(): BuilderSubjectRequest {
    return {
      ...this.subject,
      name: this.subject.name.trim(),
      fusion: this.subject.fusion?.trim() || null,
      difficulty: this.subject.difficulty?.trim() || null,
      description: this.subject.description.trim(),
      skills: this.subject.skills.map(skill => ({ name: skill.name.trim(), tier: skill.tier, description: skill.description?.trim() || null })),
      quizPrompt: this.subject.quizPrompt.trim(),
      bossFightPrompt: this.subject.bossFightPrompt.trim(),
      lore: this.subject.lore.trim(),
      relatedCertificates: this.lines(this.subjectCertificates),
      capabilities: this.subject.capabilities ?? [],
    };
  }

  private sectionPayload(): BuilderSectionRequest {
    return {
      ...this.section,
      sectionName: this.section.sectionName.trim(),
      skillKey: this.section.skillKey.trim(),
      skillName: this.section.skillName.trim(),
      resourceUrls: this.lines(this.resourceUrls),
      optionalSkill: this.section.optionalSkill?.trim() || null,
      verificationCapabilities: this.section.verificationCapabilities ?? [],
      labRequired: !!this.section.labRequired,
      githubProofRequired: !!this.section.githubProofRequired,
    };
  }

  private capabilityList(target: 'path' | 'subject' | 'section'): VerificationCapability[] {
    if (target === 'path') return this.path.capabilities ?? [];
    if (target === 'subject') return this.subject.capabilities ?? [];
    return this.section.verificationCapabilities ?? [];
  }

  private lines(value: string): string[] { return value.split(/\r?\n/).map(line => line.trim()).filter(Boolean); }
}