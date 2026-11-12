import { BuilderSectionRequest, BuilderSubjectRequest, PathRequest, SubjectSkill, VerificationCapability } from '../../shared/models/api.models';

const tiers = ['BASIC', 'INTERMEDIATE', 'ADVANCED', 'ARCHITECT'];
const capabilities: VerificationCapability[] = ['SOURCE_PACK', 'QUIZ', 'BOSS_FIGHT', 'AUDIO_TRANSCRIPT', 'GITHUB_PROOF', 'LAB', 'SEMI_FINAL', 'CERTIFICATE_METADATA', 'LORE_UNLOCK'];
type Kind = 'path' | 'subject' | 'section';

/** Accept only a single JSON document, optionally wrapped in one markdown JSON fence. */
export function sanitizeCurriculumJson(raw: string): string {
  const text = raw.replace(/^\uFEFF/, '').trim();
  const match = /^```[ \t]*(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/i.exec(text);
  if (text.includes('```') && !match) throw new Error('Use one complete JSON code block without commentary.');
  return (match ? match[1] : text).trim();
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function text(value: unknown): value is string { return typeof value === 'string' && !!value.trim(); }
function strings(value: unknown): value is string[] { return Array.isArray(value) && value.every(text); }
function optionalStrings(value: unknown): boolean { return value === undefined || strings(value); }
function optionalText(value: unknown): boolean { return value === undefined || value === null || typeof value === 'string'; }
function index(value: unknown): boolean { return Number.isInteger(value) && (value as number) >= 0; }
function validUrls(value: unknown): boolean {
  return strings(value) && value.every(url => {
    try { return ['http:', 'https:'].includes(new URL(url).protocol); } catch { return false; }
  });
}
function validCapabilities(value: unknown): boolean {
  return value === undefined || Array.isArray(value) && value.every(item => capabilities.includes(item));
}
function noProgressFields(value: Record<string, unknown>): boolean {
  return ['cleared', 'verification', 'loreUnlocked', 'nextUnlocked', 'unlocked'].every(field => !(field in value));
}
function skills(value: unknown): value is SubjectSkill[] {
  return Array.isArray(value) && value.every(skill => object(skill) && text(skill['name']) && tiers.includes(skill['tier'] as string));
}

export function parseCurriculumJson(kind: 'path', raw: string): PathRequest;
export function parseCurriculumJson(kind: 'subject', raw: string): BuilderSubjectRequest[];
export function parseCurriculumJson(kind: 'section', raw: string): BuilderSectionRequest[];
export function parseCurriculumJson(kind: Kind, raw: string): PathRequest | BuilderSubjectRequest[] | BuilderSectionRequest[] {
  let parsed: unknown;
  try { parsed = JSON.parse(sanitizeCurriculumJson(raw)); }
  catch (error) { throw new Error(error instanceof SyntaxError ? 'Invalid JSON. Paste only a JSON object or array.' : (error as Error).message); }
  if (kind === 'path') {
    if (!object(parsed) || !noProgressFields(parsed) || !text(parsed['code']) || !text(parsed['displayName']) || typeof parsed['description'] !== 'string' ||
      !strings(parsed['relatedCertificates']) || !validCapabilities(parsed['capabilities']) ||
      parsed['domain'] !== undefined && !['IT', 'GENERAL'].includes(parsed['domain'] as string)) {
      throw new Error('Path needs code, displayName, description, relatedCertificates (strings), and valid domain/capabilities.');
    }
    return parsed as unknown as PathRequest;
  }
  const items: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  if (!items.length) throw new Error(`Paste at least one ${kind}.`);
  for (const item of items) {
    if (!object(item) || !noProgressFields(item)) throw new Error(`Each ${kind} must be a JSON object without progression fields.`);
    if (kind === 'subject') {
      if (!text(item['name']) || !text(item['description']) || typeof item['weight'] !== 'number' || !Number.isFinite(item['weight']) || item['weight'] < 1 ||
        !index(item['orderIndex']) || !skills(item['skills']) || !optionalText(item['quizPrompt']) || !optionalText(item['bossFightPrompt']) ||
        !optionalText(item['lore']) || !optionalStrings(item['relatedCertificates']) || !validCapabilities(item['capabilities']) ||
        !['INSIDE', 'OUTSIDE'].includes(item['pathPlacement'] as string)) {
        throw new Error('Subjects need name, description, weight ≥ 1, orderIndex ≥ 0, skills with valid tiers, and pathPlacement.');
      }
    } else if (!text(item['sectionName']) || !text(item['skillKey']) || !text(item['skillName']) ||
      !Number.isInteger(item['sectionOrder']) || (item['sectionOrder'] as number) < 1 || !index(item['orderIndex']) ||
      !validUrls(item['resourceUrls']) || !optionalText(item['optionalSkill']) || !validCapabilities(item['verificationCapabilities'])) {
      throw new Error('Sections need sectionName, skillKey, skillName, sectionOrder ≥ 1, orderIndex ≥ 0, and HTTP(S) resourceUrls.');
    }
  }
  return kind === 'subject' ? items as BuilderSubjectRequest[] : items as BuilderSectionRequest[];
}