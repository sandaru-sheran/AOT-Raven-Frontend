import { parseCurriculumJson, sanitizeCurriculumJson } from './curriculum-json';

describe('curriculum JSON ingestion', () => {
  it('removes BOM and a complete markdown fence without changing the JSON document', () => {
    expect(sanitizeCurriculumJson('\uFEFF ```JSON\r\n{"code":"AI"}\r\n``` ')).toBe('{"code":"AI"}');
    expect(sanitizeCurriculumJson(' {"code":"AI"} ')).toBe('{"code":"AI"}');
  });
  it('rejects commentary and embedded fences', () => {
    expect(() => sanitizeCurriculumJson('Here is JSON:\n```json\n{}\n```')).toThrow();
    expect(() => sanitizeCurriculumJson('```json\n{}\n```\nother')).toThrow();
  });
  it('normalizes a single Subject into an array and checks tiers', () => {
    const subject = { name: 'Basics', description: 'Learn why', weight: 1, orderIndex: 0, pathPlacement: 'INSIDE', skills: [{ name: 'Design', tier: 'ARCHITECT' }] };
    expect(parseCurriculumJson('subject', JSON.stringify(subject))).toEqual([subject] as never);
    expect(() => parseCurriculumJson('subject', JSON.stringify({ ...subject, skills: [{ name: 'Design', tier: 'UNKNOWN' }] }))).toThrow();
  });
  it('rejects unsafe resource URLs and empty batches', () => {
    const section = { sectionName: 'Read', skillKey: 'read', skillName: 'Reading', sectionOrder: 1, orderIndex: 0, resourceUrls: ['javascript:alert(1)'] };
    expect(() => parseCurriculumJson('section', JSON.stringify(section))).toThrow();
    expect(() => parseCurriculumJson('section', '[]')).toThrow();
    expect(() => parseCurriculumJson('section', JSON.stringify({ ...section, resourceUrls: [], cleared: true }))).toThrow();
  });
});