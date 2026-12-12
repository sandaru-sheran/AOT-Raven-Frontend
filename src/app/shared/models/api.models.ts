// Dates and UUIDs arrive as strings in the backend's JSON responses.
export type Uuid = string;
export type IsoInstant = string;
export type ProofState = 'CLEARED_PENDING_REFLECTION' | 'VERIFIED_AND_SYNCED';

export interface ApiErrorResponse {
  timestamp: IsoInstant;
  status: number;
  code: string;
  message: string;
  correlationId: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: IsoInstant;
}

/**
 * Lightweight response returned by GET /api/v1/auth/me to hydrate
 * the frontend session state without exposing sensitive token values.
 */
export interface SessionResponse {
  userId: Uuid;
  email: string;
  accessTokenExpiresAt: IsoInstant;
}
export type ExecutionMode = 'EXTERNAL_CHATBOT_FREE' | 'DIRECT_API';
export type AiProviderType = 'AZURE_OPENAI' | 'OPENAI_COMPATIBLE' | 'LOCAL_LLM' | 'ANTHROPIC' | 'GEMINI';
export interface PreferencesResponse {
  executionMode: ExecutionMode;
  currency: string;
  inputMode: 'MOUSE_ENABLED' | 'KEYBOARD_ONLY';
  speechRecognition: 'ENABLED' | 'DISABLED';
  backgroundEffect?: 'both' | 'grid' | 'scanlines' | 'none';
  encounterPreference?: 'ACTIVE' | 'SNOOZED' | 'BLOCKED';
  aiProviderType?: AiProviderType | null;
  aiBaseUrl?: string | null;
  aiKeyConfigured?: boolean;
}
export interface PromptExportRequest { promptType: string; targetId: Uuid; }
export interface ChatImportRequest { targetId: Uuid; promptType: string; chatLog: string; transcript?: string; }
export interface PromptExportResponse { promptType: string; targetId: Uuid; content: string; }
export interface ChatImportResponse { accepted: boolean; parserLine: string | null; state: string; auditId: Uuid; }
export interface EncounterSubmitResponse extends EncounterResponse {
  result: string;
  attemptsLeft: number;
  unlocks?: string[];
}

export type PathDomain = 'IT' | 'GENERAL';
export type VerificationCapability =
  | 'SOURCE_PACK'
  | 'QUIZ'
  | 'BOSS_FIGHT'
  | 'AUDIO_TRANSCRIPT'
  | 'GITHUB_PROOF'
  | 'LAB'
  | 'SEMI_FINAL'
  | 'CERTIFICATE_METADATA'
  | 'LORE_UNLOCK';

export interface PathRequest {
  code: string;
  displayName: string;
  description: string;
  relatedCertificates: string[];
  domain?: PathDomain;
  capabilities?: VerificationCapability[];
}
export interface PathResponse {
  id: Uuid;
  code: string;
  displayName: string;
  description?: string | null;
  relatedCertificates?: string[] | null;
  domain?: PathDomain | null;
  capabilities?: VerificationCapability[] | null;
  subjects?: SubjectResponse[] | null;
}
export type SubjectPathPlacement = 'INSIDE' | 'OUTSIDE';
export type SkillTier = 'BASIC' | 'INTERMEDIATE' | 'ADVANCED' | 'ARCHITECT';
export interface SubjectSkill { name: string; tier: SkillTier; description?: string | null; }
export interface SubjectVerificationStatus {
  quizPassed: boolean;
  bossFightPassed: boolean;
  audioPassed: boolean;
  cleared: boolean;
  loreUnlocked: boolean;
  unlocked: boolean;
}
export interface SubjectResponse {
  id: Uuid; pathId: Uuid; name: string; fusion: string | null;
  difficulty: string | null; studyHours: number | null; pathPlacement: SubjectPathPlacement;
  description?: string | null; weight?: number | null; skills?: SubjectSkill[] | null; quizPrompt?: string | null;
  bossFightPrompt?: string | null; lore?: string | null; relatedCertificates?: string[] | null; orderIndex?: number | null;
  loreUnlocked?: boolean | null; nextUnlocked?: boolean | null; capabilities?: VerificationCapability[] | null;
  sections?: SectionResponse[] | null;
  verification?: SubjectVerificationStatus | null;
}
export interface SubjectRequest {
  name: string; fusion: string | null; difficulty: string | null; studyHours: number | null;
  pathPlacement: SubjectPathPlacement;
  description?: string; weight?: number; skills?: SubjectSkill[]; quizPrompt?: string;
  bossFightPrompt?: string; lore?: string; relatedCertificates?: string[]; orderIndex?: number;
  capabilities?: VerificationCapability[];
}
export interface SectionResponse {
  id: Uuid; subjectId: Uuid; sectionOrder: number; skillKey: string;
  skillName: string; cleared: boolean; difficultyTier?: string | null; weight?: number | null;
  sectionName?: string | null; resourceUrls?: string[] | null; optionalSkill?: string | null; orderIndex?: number | null;
  verificationCapabilities?: VerificationCapability[] | null; labRequired?: boolean | null; githubProofRequired?: boolean | null;
  description?: string | null;
}
export interface SectionRequest {
  sectionOrder: number; skillKey: string; skillName: string;
  sectionName?: string; resourceUrls?: string[]; optionalSkill?: string | null; orderIndex?: number;
  verificationCapabilities?: VerificationCapability[]; labRequired?: boolean; githubProofRequired?: boolean;
}
export interface BuilderSubjectRequest extends SubjectRequest {
  description: string; weight: number; skills: SubjectSkill[]; quizPrompt: string;
  bossFightPrompt: string; lore: string; relatedCertificates: string[]; orderIndex: number;
  capabilities: VerificationCapability[];
}
export interface BuilderSectionRequest extends SectionRequest {
  sectionName: string; resourceUrls: string[]; optionalSkill: string | null; orderIndex: number;
  verificationCapabilities: VerificationCapability[]; labRequired: boolean; githubProofRequired: boolean;
}
export interface SourcePackResponse { id: Uuid; sectionId: Uuid; revision: number; retired: boolean; content: string; }
export interface VerificationResponse {
  id: Uuid; sectionId: Uuid; state: ProofState; clearedAt: IsoInstant; syncedAt: IsoInstant | null;
  unlocks?: string[];
}
export interface CareerSkillResponse {
  id: Uuid; sectionId: Uuid; skillName: string; path: string;
  verified: boolean; lockedBaseline: boolean; verifiedAt: IsoInstant | null;
  grade?: 'BASIC' | 'INTERMEDIATE' | 'ADVANCED' | 'ARCHITECT';
  weight?: 1 | 2 | 3 | 5;
  clearanceQuality?: 'FLAWLESS' | 'STANDARD' | 'UNVERIFIED_BASELINE';
}
export interface CertificateResponse {
  id: Uuid; issuer: string; title: string; issuedOn: string;
  scope: string; evidenceUrl: string; state: 'PENDING' | 'VERIFIED' | 'REVOKED';
}
export interface EncounterResponse {
  id: Uuid; sectionId: Uuid; skillName: string; dueAt: IsoInstant; state: string;
  deadlineAt?: IsoInstant | null; attemptsLeft?: number;
}
export interface JobCheckResponse {
  id: Uuid; status: string; checkedAt: IsoInstant; manualOverride: boolean;
  sourceUrl: string | null; sourceDate: string | null; confidence: number | null;
  lowestSalary: string | null; postingCount: number;
}

export interface JobPostingRequest {
  title: string; company: string | null; sourceUrl: string; sourceDate: string;
  confidence: number; currency: string | null; explicitSalary: number | null;
  salaryPeriod: 'YEAR' | 'MONTH' | 'WEEK' | 'DAY' | null; requiredSkills: string | null;
}
export interface JobCheckRequest { manualOverride: boolean; postings: JobPostingRequest[]; }
export interface GeneratedAttemptResponse {
  id: Uuid; sectionId: Uuid; type: 'QUIZ' | 'BOSS_FIGHT'; state: string;
  currentItem: string; resultLine: string | null; evidence: string | null;
  createdAt: IsoInstant; clearedAt: IsoInstant | null;
}
export interface AudioVerificationResponse {
  sectionId: Uuid; resultLine: string | null; passed: boolean; tier: string | null;
  accessTokensRemaining: number; penaltyLabRequired: boolean;
  hardeningModuleAwarded: boolean; transcriptExpiresAt: IsoInstant | null;
}
export interface SubjectAttemptResponse {
  id: Uuid; subjectId: Uuid; type: 'QUIZ' | 'BOSS_FIGHT'; state: string;
  currentItem: string; resultLine: string | null;
}
export interface SubjectAudioResponse {
  subjectId: Uuid; passed: boolean; resultLine: string | null;
}
export interface ProofRequest { quizScore: number; bossPassed: boolean; audioPassed: boolean; githubProofUrl: string; }
export interface ReflectionResponse { id: Uuid; verificationId: Uuid; bulletOne: string; bulletTwo: string; }
export interface CertificateSubmissionRequest {
  issuer: string; title: string; issuedOn: string; scope: string; evidenceUrl: string;
  costCents: number; paywall: boolean;
}
export interface PortfolioSyncStatusResponse {
  id: Uuid; eventType: 'SKILL' | 'CERTIFICATE'; state: string;
  attemptCount: number; nextAttemptAt: IsoInstant;
}
export type OperationPhase = 'DESIGN' | 'BUILD' | 'BREAK' | 'HARDEN' | 'REPORT' | 'DEFEND';
export interface PhaseEvidence { phase: OperationPhase; evidence: string; }
export interface SemiFinalResponse {
  id: Uuid; subjectId: Uuid; status: string; score: number | null; resultLine: string | null;
  remediationPhase: string | null; remediation: string | null; evidence: PhaseEvidence[];
  createdAt: IsoInstant; evaluatedAt: IsoInstant | null;
}
export interface RavenCoreResponse {
  id: Uuid; status: string; score: number | null; resultLine: string | null;
  remediationPhase: string | null; remediation: string | null; finalToken: string | null;
  evidence: PhaseEvidence[]; packs: { packId: Uuid; sectionId: Uuid; subjectId: Uuid; path: string; revision: number; sourceIds: string }[];
  createdAt: IsoInstant; evaluatedAt: IsoInstant | null;
}