import { CareerSkillResponse, PathResponse, SectionResponse, SubjectResponse } from '../models/api.models';
import { LearningPath, Resource, Section, Skill, SkillTier, Subject } from '../models/models';
import { pathPercent, sectionPercent, skillTier } from './learning-cards';

function tier(value: string | null | undefined): SkillTier {
  return skillTier(value) as SkillTier;
}

function safeResource(url: string): boolean {
  try { return new URL(url).protocol === 'https:'; } catch { return false; }
}

function resource(url: string, sectionId: string, index: number): Resource {
  const type = /\.pdf(?:[?#]|$)/i.test(url) ? 'pdf'
    : /\.(?:mp4|webm|ogg)(?:[?#]|$)/i.test(url) || /(?:youtube\.com|youtu\.be)/i.test(new URL(url).hostname)
      ? 'video' : 'link';
  return { id: `${sectionId}:resource:${index}`, title: `Resource ${index + 1}`, type, url,
    metaText: new URL(url).hostname };
}

export function toLearningPath(path: PathResponse, subjects: SubjectResponse[], sections: SectionResponse[],
  verified: CareerSkillResponse[]): LearningPath {
  const owned = subjects.filter(subject => subject.pathId === path.id && subject.pathPlacement !== 'OUTSIDE');
  const skillMap = new Map<string, Skill>();
  const confirmed = new Set(verified.filter(skill => skill.verified && !skill.lockedBaseline && skill.path === path.code)
    .map(skill => skill.skillName.toLowerCase()));
  for (const subject of owned) {
    for (const entry of subject.skills ?? []) {
      const key = entry.name.toLowerCase();
      const id = `${path.id}:${key}`;
      const existing = skillMap.get(id);
      skillMap.set(id, { id, name: entry.name, description: entry.description ?? existing?.description ?? '',
        tier: tier(entry.tier), isVerified: confirmed.has(key) });
    }
  }
  const mappedSubjects: Subject[] = owned.map(subject => {
    const mappedSections: Section[] = sections.filter(section => section.subjectId === subject.id).map(section => ({
      id: section.id, name: section.sectionName?.trim() || section.skillName,
      description: section.description ?? '', weight: section.weight ?? 0,
      skillIds: (subject.skills ?? []).filter(skill => [section.skillName, section.optionalSkill].includes(skill.name))
        .map(skill => `${path.id}:${skill.name.toLowerCase()}`),
      resources: (section.resourceUrls ?? []).filter(safeResource).map((url, index) => resource(url, section.id, index)),
      isCompleted: section.cleared, isAudioVerified: false, isQuizVerified: false,
      challengeQuestion: 'Answer the key concepts in this section.',
      audioTopicPrompt: 'Explain the core principles of this section in a 2-minute audio brief.',
    }));
    return { id: subject.id, name: subject.name, description: subject.description ?? '', weight: subject.weight ?? 0,
      skillIds: (subject.skills ?? []).map(skill => `${path.id}:${skill.name.toLowerCase()}`),
      sections: mappedSections, progressPercentage: sectionPercent(sections.filter(section => section.subjectId === subject.id)) ?? 0,
      isAudioVerified: subject.verification?.audioPassed ?? false, isSemiFinalBossDefeated: false,
      semiFinalBossQuestion: 'Demonstrate your understanding of this subject.',
      audioTopicPrompt: 'Explain the core concepts of this subject.' };
  });
  return { id: path.id, name: path.displayName, description: path.description ?? '', skills: [...skillMap.values()],
    subjects: mappedSubjects, progressPercentage: pathPercent(path, subjects, sections) ?? 0,
    isFinalBossDefeated: false, finalBossQuestion: 'Demonstrate your understanding of this learning path.' };
}