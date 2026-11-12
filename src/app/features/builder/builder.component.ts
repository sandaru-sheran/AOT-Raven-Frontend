import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { ApiFailure } from '../../core/api/api-error';
import {
  BuilderSectionRequest, BuilderSubjectRequest, CertificateResponse, CertificateSubmissionRequest, PathDomain, PathRequest, VerificationCapability,
} from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';
import { parseCurriculumJson } from './curriculum-json';

type DraftKind = 'path' | 'subject' | 'section';

@Component({
  selector: 'app-builder-view',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './builder.component.html'
})
export class BuilderView {
  private readonly api = inject(AotrApi);

  protected readonly allCapabilities: VerificationCapability[] = [
    'SOURCE_PACK', 'LAB', 'QUIZ', 'BOSS_FIGHT', 'AUDIO_TRANSCRIPT', 'GITHUB_PROOF',
    'SEMI_FINAL', 'CERTIFICATE_METADATA', 'LORE_UNLOCK',
  ];
  protected readonly itCapabilities: VerificationCapability[] = [...this.allCapabilities];
  protected readonly generalCapabilities: VerificationCapability[] = ['QUIZ', 'AUDIO_TRANSCRIPT', 'CERTIFICATE_METADATA'];

  protected path: PathRequest = {
    code: '', displayName: '', description: '', relatedCertificates: [], domain: 'IT', capabilities: [...this.itCapabilities],
  };
  protected subject: BuilderSubjectRequest = {
    name: '', fusion: null, difficulty: null, studyHours: null, pathPlacement: 'INSIDE',
    description: '', weight: 1, skills: [], quizPrompt: '', bossFightPrompt: '', lore: '',
    relatedCertificates: [], orderIndex: 0, capabilities: [...this.itCapabilities],
  };
  protected section: BuilderSectionRequest = {
    sectionOrder: 1, skillKey: '', skillName: '', sectionName: '', resourceUrls: [], optionalSkill: null,
    orderIndex: 0, verificationCapabilities: [...this.itCapabilities], labRequired: true, githubProofRequired: true,
  };

  protected pathCertificates = '';
  protected subjectCertificates = '';
  protected resourceUrls = '';
  protected pathTopic = '';
  protected pathBrief = '';
  protected subjectPathCode = '';
  protected subjectPathId = '';
  protected sectionSubjectId = '';
  protected readonly pathJson = signal('');
  protected readonly subjectJson = signal('');
  protected readonly sectionJson = signal('');
  protected readonly pathPaste = signal('');
  protected readonly subjectPaste = signal('');
  protected readonly sectionPaste = signal('');
  protected readonly pathPreview = signal('');
  protected readonly subjectPreview = signal('');
  protected readonly sectionPreview = signal('');
  protected readonly status = signal('');
  protected readonly error = signal('');
  protected readonly loadingAction = signal('');
  protected readonly certificateEvidence = signal<CertificateResponse[]>([]);
  protected readonly certificateError = signal('');
  protected certificateDraft: CertificateSubmissionRequest = {
    issuer: '', title: '', issuedOn: '', scope: '', evidenceUrl: '', costCents: 0, paywall: false,
  };

  protected loadCertificateEvidence(): void {
    this.certificateError.set('');
    this.api.certificateEvidence().subscribe({
      next: value => this.certificateEvidence.set(value),
      error: error => this.certificateError.set(failureMessage(error)),
    });
  }

  protected submitCertificate(): void {
    if (this.loadingAction() || !this.certificateDraft.issuer.trim() || !this.certificateDraft.title.trim() ||
      !this.certificateDraft.issuedOn || !this.certificateDraft.scope.trim() || !this.validUrl(this.certificateDraft.evidenceUrl)) return;
    this.loadingAction.set('certificate'); this.error.set('');
    this.api.submitCertificate(this.certificateDraft).subscribe({
      next: value => {
        this.certificateEvidence.update(items => [...items, value]);
        this.certificateDraft = { issuer: '', title: '', issuedOn: '', scope: '', evidenceUrl: '', costCents: 0, paywall: false };
        this.status.set('Certificate evidence submitted for server review.');
      },
      error: error => { this.error.set(failureMessage(error)); this.loadingAction.set(''); },
      complete: () => this.loadingAction.set(''),
    });
  }

  protected changeCertificate(id: string, action: 'verify' | 'revoke'): void {
    if (this.loadingAction()) return;
    this.loadingAction.set('certificate'); this.error.set('');
    const request = action === 'verify' ? this.api.verifyCertificate(id) : this.api.revokeCertificate(id);
    request.subscribe({
      next: value => this.certificateEvidence.update(items => items.map(item => item.id === id ? value : item)),
      error: error => { this.error.set(failureMessage(error)); this.loadingAction.set(''); },
      complete: () => this.loadingAction.set(''),
    });
  }

  protected validUrl(value: string): boolean {
    try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
  }

  protected applyDomain(domain: PathDomain): void {
    const capabilities = domain === 'IT' ? this.itCapabilities : this.generalCapabilities;
    this.path.domain = domain;
    this.path.capabilities = [...capabilities];
    this.subject.capabilities = [...capabilities];
    this.section.verificationCapabilities = [...capabilities];
    this.section.labRequired = capabilities.includes('LAB');
    this.section.githubProofRequired = capabilities.includes('GITHUB_PROOF');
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
      this.section.labRequired = next.includes('LAB');
      this.section.githubProofRequired = next.includes('GITHUB_PROOF');
    }
  }

  protected addSkill(): void { this.subject.skills.push({ name: '', tier: 'BASIC' }); }
  protected removeSkill(index: number): void { this.subject.skills.splice(index, 1); }
  protected skillsValid(): boolean { return this.subject.skills.every(skill => !!skill.name.trim()); }
  protected subjectNumbersValid(): boolean {
    return Number.isFinite(this.subject.weight) && this.subject.weight >= 1 &&
      Number.isInteger(this.subject.orderIndex) && this.subject.orderIndex >= 0 &&
      (this.subject.studyHours === null || Number.isFinite(this.subject.studyHours) && this.subject.studyHours >= 0);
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

  protected exportPath(): void {
    if (!this.path.code.trim() || !this.path.displayName.trim()) return;
    this.pathJson.set(JSON.stringify(this.pathPayload(), null, 2));
  }

  protected exportSubject(): void {
    if (!this.subjectPathCode.trim() || !this.subject.name.trim() || !this.subjectNumbersValid() || !this.skillsValid()) return;
    this.subjectJson.set(JSON.stringify({ pathCode: this.subjectPathCode.trim(), ...this.subjectPayload() }, null, 2));
  }

  protected exportSection(): void {
    if (!this.sectionSubjectId.trim() || !this.section.sectionName.trim() || !this.section.skillKey.trim() ||
      !this.section.skillName.trim() || !this.sectionNumbersValid() || !this.urlsValid()) return;
    this.sectionJson.set(JSON.stringify({ subjectId: this.sectionSubjectId.trim(), ...this.sectionPayload() }, null, 2));
  }

  protected copyPrompt(kind: DraftKind): void {
    const prompt = this.localPrompt(kind);
    this.setJson(kind, prompt);
    this.status.set(`${kind.toUpperCase()} prompt generated. Copy it from the text area.`);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(prompt).then(
        () => this.status.set(`${kind.toUpperCase()} prompt copied to clipboard.`),
        () => this.status.set(`${kind.toUpperCase()} prompt generated. Copy it from the text area.`),
      );
    }
  }

  protected requestBackendPrompt(kind: DraftKind): void {
    if (this.loadingAction()) return;
    if (kind === 'path' && !this.pathTopic.trim() || kind === 'subject' && !this.subjectPathId.trim() || kind === 'section' && !this.sectionSubjectId.trim()) {
      this.error.set('Enter a topic or parent ID before requesting a prompt.'); return;
    }
    this.error.set(''); this.status.set(''); this.loadingAction.set(`prompt-${kind}`);
    const request = kind === 'path'
      ? this.api.buildPathPrompt({ topic: this.pathTopic.trim(), description: this.pathBrief.trim(), domain: this.path.domain ?? 'IT', capabilities: this.path.capabilities ?? [] })
      : kind === 'subject'
        ? this.api.buildSubjectPrompt(this.subjectPathId.trim())
        : this.api.buildSectionPrompt(this.sectionSubjectId.trim());
    request.subscribe({
      next: response => { this.setJson(kind, response.content); this.status.set(`${kind.toUpperCase()} prompt loaded from backend. Copy it from the text area.`); },
      error: error => this.setPending(error, `Backend prompt endpoint is not available yet. Use the local ${kind} prompt/export flow.`),
      complete: () => this.loadingAction.set(''),
    });
  }

  protected preview(kind: DraftKind): void {
    this.error.set(''); this.status.set('');
    try {
      const parsed = this.parse(kind);
      this.setPreview(kind, JSON.stringify(parsed, null, 2));
      this.status.set(`${kind.toUpperCase()} JSON is ready to import. The server will validate it again.`);
    } catch (error) {
      this.setPreview(kind, '');
      this.error.set((error as Error).message);
    }
  }

  protected importJson(kind: DraftKind): void {
    if (this.loadingAction()) return;
    this.error.set(''); this.status.set('');
    if (kind === 'subject' && !this.subjectPathId.trim() || kind === 'section' && !this.sectionSubjectId.trim()) {
      this.error.set('Enter the parent ID before importing.'); return;
    }
    let parsed: PathRequest | BuilderSubjectRequest[] | BuilderSectionRequest[];
    try { parsed = this.parse(kind); }
    catch (error) { this.error.set((error as Error).message); return; }
    this.loadingAction.set(`import-${kind}`);
    const request: Observable<unknown> = kind === 'path'
      ? this.api.importPath(parsed as PathRequest)
      : kind === 'subject'
        ? this.api.importSubjects(this.subjectPathId.trim(), parsed as BuilderSubjectRequest[])
        : this.api.importSections(this.sectionSubjectId.trim(), parsed as BuilderSectionRequest[]);
    request.subscribe({
      next: () => this.status.set(`${kind.toUpperCase()} import completed by backend.`),
      error: error => this.setPending(error, 'Backend import endpoint is not available yet. Export this JSON and save it manually later.'),
      complete: () => this.loadingAction.set(''),
    });
  }

  private pathPayload(): PathRequest {
    return {
      ...this.path,
      code: this.path.code.trim(),
      displayName: this.path.displayName.trim(),
      description: this.path.description.trim(),
      relatedCertificates: this.lines(this.pathCertificates),
      domain: this.path.domain ?? 'IT',
      capabilities: this.path.capabilities ?? [],
    };
  }

  private subjectPayload(): BuilderSubjectRequest {
    return {
      ...this.subject,
      name: this.subject.name.trim(),
      skills: this.subject.skills.map(skill => ({ name: skill.name.trim(), tier: skill.tier })),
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

  private localPrompt(kind: DraftKind): string {
    if (kind === 'path') {
      return `Build an AOTR curriculum Path JSON object for ${this.pathTopic || this.path.displayName || 'a technical learning Path'}. Brief: ${this.pathBrief || this.path.description || 'No brief provided'}. Return only JSON with code, displayName, description, domain, capabilities, and relatedCertificates. Default to IT-first technical depth when domain is IT. Capabilities: ${(this.path.capabilities ?? []).join(', ')}.`;
    }
    if (kind === 'subject') {
      return `Build an array of AOTR Subject JSON objects for Path ${this.subjectPathCode || this.subjectPathId || '[PATH]'}. Return only JSON. Include name, description, fusion, difficulty, studyHours, pathPlacement, weight, orderIndex, skills, quizPrompt, bossFightPrompt, lore, relatedCertificates, and capabilities. Keep technical verification explicit when capabilities include labs, GitHub proof, Source Packs, quiz, or boss fight.`;
    }
    return `Build an array of AOTR Section JSON objects for Subject ${this.sectionSubjectId || '[SUBJECT_ID]'}. Return only JSON. Include sectionName, skillKey, skillName, sectionOrder, orderIndex, resourceUrls, optionalSkill, verificationCapabilities, labRequired, and githubProofRequired. Do not claim completion or clearance; backend proof remains authoritative.`;
  }

  private capabilityList(target: 'path' | 'subject' | 'section'): VerificationCapability[] {
    if (target === 'path') return this.path.capabilities ?? [];
    if (target === 'subject') return this.subject.capabilities ?? [];
    return this.section.verificationCapabilities ?? [];
  }

  private setJson(kind: DraftKind, value: string): void {
    if (kind === 'path') this.pathJson.set(value);
    if (kind === 'subject') this.subjectJson.set(value);
    if (kind === 'section') this.sectionJson.set(value);
  }

  private setPreview(kind: DraftKind, value: string): void {
    if (kind === 'path') this.pathPreview.set(value);
    if (kind === 'subject') this.subjectPreview.set(value);
    if (kind === 'section') this.sectionPreview.set(value);
  }

  private pasted(kind: DraftKind): string {
    if (kind === 'path') return this.pathPaste();
    if (kind === 'subject') return this.subjectPaste();
    return this.sectionPaste();
  }

  private parse(kind: DraftKind): PathRequest | BuilderSubjectRequest[] | BuilderSectionRequest[] {
    if (kind === 'path') return parseCurriculumJson('path', this.pasted(kind));
    if (kind === 'subject') return parseCurriculumJson('subject', this.pasted(kind));
    return parseCurriculumJson('section', this.pasted(kind));
  }

  private setPending(error: unknown, pendingMessage: string): void {
    this.loadingAction.set('');
    if (error instanceof ApiFailure && error.kind === 'missing') {
      this.status.set(pendingMessage);
      return;
    }
    this.error.set(failureMessage(error));
  }

  private lines(value: string): string[] { return value.split(/\r?\n/).map(line => line.trim()).filter(Boolean); }
}