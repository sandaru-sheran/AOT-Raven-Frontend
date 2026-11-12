import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CareerSkillResponse, PathResponse, SectionResponse, SubjectResponse } from '../models/api.models';
import { LearningPath, Resource, Section, Skill, Subject } from '../models/models';
import { toLearningPath } from './learning-model-adapter';
import { pathPercent, sectionPercent, subjectSkills } from './learning-cards';
import { MockVerification } from './mock-verification.component';

@Component({
  selector: 'app-learning-cards', standalone: true, imports: [RouterLink, MockVerification],
  templateUrl: './learning-cards.component.html',
})
export class LearningCards {
  readonly path = input<PathResponse | null>(null);
  readonly subjects = input<SubjectResponse[]>([]);
  readonly sections = input<SectionResponse[]>([]);
  readonly verified = input<CareerSkillResponse[]>([]);
  readonly learning = input<LearningPath | null>(null);

  protected readonly pathOpen = signal(false);
  protected readonly activePanel = signal<string | null>(null);
  protected readonly selectedSkill = signal<string | null>(null);
  protected readonly finalBossApproved = signal(false);

  protected readonly learningPath = computed(() => this.learning() ?? (this.path()
    ? toLearningPath(this.path()!, this.subjects(), this.sections(), this.verified()) : null));
  protected readonly percent = computed(() => this.learning() ? this.learning()!.progressPercentage
    : this.path() ? pathPercent(this.path()!, this.subjects(), this.sections()) : null);
  protected readonly skills = computed(() => this.learningPath()?.skills ?? []);
  protected readonly currentSkill = computed(() => this.skills().find(skill => skill.id === this.selectedSkill())
    ?? this.skills()[0] ?? null);
  protected readonly finalBossDemo = computed(() => this.finalBossApproved());

  protected togglePath(): void {
    this.pathOpen.update(open => !open);
    if (!this.pathOpen()) this.activePanel.set(null);
  }
  protected panelOpen(panel: string): boolean { return this.activePanel() === panel; }
  protected togglePanel(panel: string): void {
    this.activePanel.update(current => current === panel ? null : panel);
  }
  protected width(subject: Subject): number { return subject.weight > 0 ? subject.weight : 1; }
  protected cmd(name: string): string { return name.toLowerCase(); }
  protected approveFinalBoss(_url: string | null): void {
    this.finalBossApproved.set(true);
  }
}

@Component({
  selector: 'app-subject-card', standalone: true, imports: [RouterLink, MockVerification],
  templateUrl: './subject-card.component.html',
})
export class SubjectCard {
  readonly subject = input.required<SubjectResponse>();
  readonly sections = input<SectionResponse[]>([]);
  readonly verified = input<CareerSkillResponse[]>([]);
  readonly pathCode = input('');
  readonly learning = input<Subject | null>(null);
  readonly accessible = input(true);

  protected readonly open = signal(false);
  protected readonly activePanel = signal<string | null>(null);
  protected readonly bossApproved = signal(false);
  protected readonly audioApproved = signal(false);
  protected readonly learningSubject = computed(() => this.learning() ?? toLearningPath(
    { id: this.subject().pathId, code: this.pathCode(), displayName: this.pathCode() },
    [this.subject()], this.sections(), this.verified()).subjects[0]);
  protected readonly percent = computed(() => this.learning() ? this.learning()!.progressPercentage
    : sectionPercent(this.sections()));
  protected readonly skills = computed(() => subjectSkills(this.subject(), this.verified(), this.pathCode())
    .map(skill => ({ ...skill, isVerified: skill.verified })));
  protected readonly bossDemo = computed(() => this.bossApproved());
  protected readonly audioDemo = computed(() => this.audioApproved());

  protected toggleCard(): void {
    this.open.update(value => !value);
    if (!this.open()) this.activePanel.set(null);
  }
  protected panelOpen(panel: string): boolean { return this.activePanel() === panel; }
  protected togglePanel(panel: string): void {
    this.activePanel.update(current => current === panel ? null : panel);
  }
  protected approveBoss(): void { this.bossApproved.set(true); }
  protected approveAudio(url: string | null): void { if (url) this.audioApproved.set(true); }
}

@Component({
  selector: 'app-section-cards', standalone: true,
  templateUrl: './section-cards.component.html',
})
export class SectionCards {
  private readonly sanitizer = inject(DomSanitizer);
  
  readonly sections = input<SectionResponse[]>([]);
  readonly subject = input<SubjectResponse | null>(null);
  readonly verified = input<CareerSkillResponse[]>([]);
  readonly pathCode = input('');
  readonly learning = input<Section[] | null>(null);
  
  readonly model = computed<Section[]>(() => {
    if (this.learning()) return this.learning()!;
    const currentSubject = this.subject();
    if (currentSubject) return toLearningPath(
      { id: currentSubject.pathId, code: this.pathCode(), displayName: this.pathCode() },
      [currentSubject], this.sections(), this.verified()).subjects[0].sections;
    return this.sections().map(section => ({
      id: section.id, name: section.sectionName?.trim() || section.skillName, description: section.description ?? '',
      weight: section.weight ?? 0, skillIds: [],
      resources: this.urls(section).map((url, index): Resource => ({ id: `${section.id}:resource:${index}`,
        title: `Resource ${index + 1}`, type: this.resourceType(url).toLowerCase() as Resource['type'], url, metaText: this.host(url) })),
      isCompleted: section.cleared, isAudioVerified: false, isQuizVerified: false,
      challengeQuestion: 'Answer the key concepts in this section.',
      audioTopicPrompt: 'Explain the core principles of this section in a 2-minute audio brief.'
    }));
  });

  private readonly approvals = signal<Record<string, { audioUrl?: string; quiz?: boolean }>>({});
  protected readonly inputTokens = signal<Record<string, { quiz?: string; audio?: string }>>({});
  
  protected readonly openCards = signal<Record<string, boolean>>({});
  // This signal tracks the actively open panel for each section ID (accordion style)
  protected readonly activePanels = signal<Record<string, string | null>>({});
  protected readonly openResources = signal<Record<string, string | null>>({});

  protected learningSections(): Section[] { 
    return this.model().map(section => ({ ...section,
      audioVerificationUrl: this.approvals()[section.id]?.audioUrl ?? section.audioVerificationUrl,
      isAudioVerified: section.isAudioVerified || !!this.approvals()[section.id]?.audioUrl,
      isQuizVerified: section.isQuizVerified || !!this.approvals()[section.id]?.quiz 
    })); 
  }

  // State Checks & Toggles
  protected cardOpen(id: string): boolean { return !!this.openCards()[id]; }
  protected toggleCard(id: string): void {
    const closing = this.cardOpen(id);
    this.openCards.update(current => ({ ...current, [id]: !closing }));
    if (closing) {
      this.activePanels.update(current => ({ ...current, [id]: null }));
      this.openResources.update(current => ({ ...current, [id]: null }));
    }
  }
  
  protected panelOpen(id: string, panel: string): boolean { return this.activePanels()[id] === panel; }
  protected togglePanel(id: string, panel: string): void {
    this.activePanels.update(current => ({ ...current, [id]: current[id] === panel ? null : panel }));
    if (panel === 'resources' && !this.panelOpen(id, 'resources')) {
      this.openResources.update(current => ({ ...current, [id]: null }));
    }
  }

  protected resourceOpen(id: string, url: string): boolean { return this.openResources()[id] === url; }
  protected toggleResource(id: string, url: string): void {
    this.openResources.update(current => ({ ...current, [id]: current[id] === url ? null : url }));
  }

  // Approvals
  protected approveAudio(id: string, url: string | null): void {
    if (url) this.approvals.update(current => ({ ...current, [id]: { ...current[id], audioUrl: url } }));
  }
  protected approveQuiz(id: string): void {
    this.approvals.update(current => ({ ...current, [id]: { ...current[id], quiz: true } }));
  }

  // Token Tracking & Generation
  protected updateToken(id: string, type: 'quiz' | 'audio', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.inputTokens.update(current => ({
      ...current,
      [id]: { ...current[id], [type]: value }
    }));
  }
  protected hasToken(id: string, type: 'quiz' | 'audio'): boolean {
    return !!this.inputTokens()[id]?.[type]?.trim();
  }
  protected copyPrompt(challenge: string | undefined, type: string): void {
    if (!challenge) return;
    const prompt = `I am submitting an answer for a ${type}. Question/Topic: "${challenge}". Please evaluate my response. If it is correct and demonstrates understanding, reply ONLY with a unique 6-character alphanumeric verification token.`;
    navigator.clipboard.writeText(prompt).then(() => alert('Prompt copied to clipboard! Paste this to your AI agent.'));
  }

  // URL & Resource Utilities
  protected skillFor(section: Section): Skill[] {
    if (!this.subject()) return [];
    const available = toLearningPath({ id: this.subject()!.pathId, code: this.pathCode(), displayName: this.pathCode() },
      [this.subject()!], this.sections(), this.verified()).skills;
    return (section.skillIds ?? []).map(id => available.find(skill => skill.id === id)).filter((skill): skill is Skill => !!skill);
  }
  protected urls(section: SectionResponse): string[] {
    return (section.resourceUrls ?? []).filter(url => {
      try { return new URL(url).protocol === 'https:'; } catch { return false; }
    });
  }
  protected resourceType(url: string): string {
    if (/\.pdf(?:[?#]|$)/i.test(url)) return 'PDF';
    if (this.isDirectVideo(url) || this.isYouTube(url)) return 'Video';
    return 'Link';
  }
  protected isDirectVideo(url: string): boolean {
    try { const parsed = new URL(url); return parsed.protocol === 'https:' && /\.(?:mp4|webm|ogg)$/i.test(parsed.pathname); }
    catch { return false; }
  }
  protected expandable(url: string): boolean {
    return this.isDirectVideo(url) || this.isYouTube(url) || this.resourceType(url) === 'PDF';
  }
  protected host(url: string): string { return new URL(url).hostname; }
  
  protected extractYouTubeId(url: string): string | null {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
      let id: string | null = null;
      if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(parsed.hostname)) {
        id = parsed.pathname === '/watch' ? parsed.searchParams.get('v')
          : parsed.pathname.match(/^\/(?:embed|v|shorts)\/([\w-]{11})\/?$/)?.[1] ?? null;
      } else if (parsed.hostname === 'youtu.be') {
        id = parsed.pathname.match(/^\/([\w-]{11})\/?$/)?.[1] ?? null;
      } else if (parsed.hostname === 'www.youtube-nocookie.com') {
        id = parsed.pathname.match(/^\/embed\/([\w-]{11})\/?$/)?.[1] ?? null;
      }
      return id && /^[\w-]{11}$/.test(id) ? id : null;
    } catch { return null; }
  }
  protected getYouTubeEmbedUrl(url: string): SafeResourceUrl | null {
    const id = this.extractYouTubeId(url);
    return id ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${id}?rel=0`) : null;
  }
  protected isYouTube(url: string): boolean {
    return !!this.extractYouTubeId(url);
  }
}