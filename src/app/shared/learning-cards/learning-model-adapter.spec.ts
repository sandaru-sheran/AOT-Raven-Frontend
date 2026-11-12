import { PathResponse, SubjectResponse, SectionResponse } from '../models/api.models';
import { mockLearningPaths, mockSections, mockSubjects } from './learning-mock-data';
import { toLearningPath } from './learning-model-adapter';

describe('Learning model projection', () => {
  it('provides complete typed preview arrays with nested resources and default verification states', () => {
    expect(mockLearningPaths[0].subjects.length).toBe(mockSubjects.length);
    expect(mockSubjects.reduce((total, subject) => total + subject.sections.length, 0)).toBe(mockSections.length);
    expect(mockSections[0].resources[0].type).toBe('video');
    expect(mockLearningPaths[0].isFinalBossDefeated).toBeFalse();
  });

  it('maps legacy data without granting absent proof or exposing unsafe resource URLs', () => {
    const path: PathResponse = { id: 'p', code: 'AI', displayName: 'AI' };
    const subject: SubjectResponse = { id: 's', pathId: 'p', name: 'Subject', fusion: null, difficulty: null,
      studyHours: null, pathPlacement: 'INSIDE', weight: 2, skills: [{ name: 'Skill', tier: 'ADVANCED' }] };
    const section: SectionResponse = { id: 'x', subjectId: 's', sectionOrder: 1, skillKey: 'skill', skillName: 'Skill',
      cleared: false, weight: 3, resourceUrls: ['javascript:alert(1)', 'https://example.org/lesson.pdf'] };
    const projected = toLearningPath(path, [subject], [section], []);
    expect(projected.skills[0].tier).toBe(3);
    expect(projected.skills[0].isVerified).toBeFalse();
    expect(projected.subjects[0].sections[0].resources.map(resource => resource.type)).toEqual(['pdf']);
    expect(projected.subjects[0].sections[0].isAudioVerified).toBeFalse();
    expect(projected.subjects[0].isSemiFinalBossDefeated).toBeFalse();
    expect(projected.isFinalBossDefeated).toBeFalse();
  });
});