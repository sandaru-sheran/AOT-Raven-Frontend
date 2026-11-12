import { CareerSkillResponse, PathResponse, SectionResponse, SubjectResponse, SubjectSkill } from '../models/api.models';

export type LearningSkill = { id: string; name: string; tier: number; verified: boolean; description?: string | null };

export function skillTier(value: string | null | undefined): number {
  return ({ BASIC: 1, INTERMEDIATE: 2, ADVANCED: 3, ARCHITECT: 4 } as Record<string, number>)[value ?? ''] ?? 1;
}

export function learningSkills(subjects: SubjectResponse[], verified: CareerSkillResponse[], pathCode: string): LearningSkill[] {
  const confirmed = new Set(verified.filter(skill => skill.verified && !skill.lockedBaseline)
    .map(skill => `${skill.path}\0${skill.skillName.toLowerCase()}`));
  const skills = new Map<string, LearningSkill>();
  for (const subject of subjects) {
    for (const skill of subject.skills ?? []) {
      const id = skill.name.toLowerCase();
      const tier = skillTier(skill.tier);
      const previous = skills.get(id);
      skills.set(id, { id, name: skill.name, tier: Math.max(tier, previous?.tier ?? 0), description: skill.description ?? previous?.description,
        verified: confirmed.has(`${pathCode}\0${id}`) || previous?.verified === true });
    }
  }
  return [...skills.values()].sort((a, b) => Number(b.verified) - Number(a.verified) || b.tier - a.tier || a.name.localeCompare(b.name));
}

export function subjectSkills(subject: SubjectResponse, verified: CareerSkillResponse[], pathCode: string): LearningSkill[] {
  const confirmed = new Set(verified.filter(skill => skill.verified && !skill.lockedBaseline && skill.path === pathCode)
    .map(skill => skill.skillName.toLowerCase()));
  return (subject.skills ?? []).map((skill: SubjectSkill) => ({ id: skill.name, name: skill.name,
    tier: skillTier(skill.tier), verified: confirmed.has(skill.name.toLowerCase()) }))
    .sort((a, b) => Number(b.verified) - Number(a.verified) || b.tier - a.tier || a.name.localeCompare(b.name));
}

export function sectionPercent(sections: SectionResponse[]): number | null {
  if (!sections.length) return null;
  const weights = sections.map(section => section.weight).filter((weight): weight is number => typeof weight === 'number' && weight > 0);
  if (weights.length !== sections.length) return null;
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return Math.round(sections.reduce((sum, section) => sum + (section.cleared ? section.weight! : 0), 0) * 100 / total);
}

export function pathPercent(path: PathResponse, subjects: SubjectResponse[], sections: SectionResponse[]): number | null {
  const owned = subjects.filter(subject => subject.pathId === path.id && subject.pathPlacement !== 'OUTSIDE');
  if (!owned.length || owned.some(subject => typeof subject.weight !== 'number' || subject.weight <= 0)) return null;
  const progress = owned.map(subject => ({ weight: subject.weight!, percent: sectionPercent(sections.filter(section => section.subjectId === subject.id)) }));
  if (progress.some(item => item.percent === null)) return null;
  const total = progress.reduce((sum, item) => sum + item.weight, 0);
  return Math.round(progress.reduce((sum, item) => sum + item.weight * item.percent!, 0) / total);
}