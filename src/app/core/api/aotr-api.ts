import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, throwError, timeout, TimeoutError } from 'rxjs';
import {
  AudioVerificationResponse, CareerSkillResponse, CertificateResponse, EncounterResponse, GeneratedAttemptResponse,
  JobCheckRequest, JobCheckResponse, PathResponse, SectionRequest, SectionResponse,
  SourcePackResponse, SubjectRequest, SubjectResponse, Uuid, VerificationResponse, ProofRequest,
  ReflectionResponse, CertificateSubmissionRequest, PortfolioSyncStatusResponse, OperationPhase,
  SemiFinalResponse, RavenCoreResponse, PreferencesResponse, PromptExportRequest, PromptExportResponse,
  BuilderSectionRequest, BuilderSubjectRequest, ChatImportRequest, ChatImportResponse, EncounterSubmitResponse,
  PathRequest, SessionResponse, SubjectAttemptResponse, SubjectAudioResponse,
} from '../../shared/models/api.models';
import { API_BASE_URL } from './api.config';
import { ApiFailure, toApiFailure } from './api-error';

@Injectable({ providedIn: 'root' })
export class AotrApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL).replace(/\/$/, '');

  private call<T>(request: Observable<T>): Observable<T> {
    return request.pipe(
      timeout({ first: 3_600_000 }),
      catchError((error: unknown) => throwError(() => error instanceof ApiFailure ? error :
        error instanceof HttpErrorResponse ? toApiFailure(error) :
          error instanceof TimeoutError ? new ApiFailure('timeout', 'The request timed out. Please retry later.', 0, null, null) :
            new ApiFailure('server', 'The request could not be completed.', 0, null, null))),
    );
  }

  login(identifier: string, password: string) {
    return this.call(this.http.post<void>(`${this.base}/auth/login`, {
      username: identifier,
      email: identifier,
      password,
    }));
  }
  register(username: string, email: string, password: string) {
    return this.call(this.http.post<void>(`${this.base}/auth/register`, { username, email, password }));
  }
  me() { return this.call(this.http.get<SessionResponse>(`${this.base}/auth/me`)); }
  health() { return this.call(this.http.get<{ status: string; version?: string }>(`${this.base}/health`)); }
  preferences() { return this.call(this.http.get<PreferencesResponse>(`${this.base}/prefs`)); }
  updatePreferences(request: { executionMode: string; speechRecognition?: string }) { return this.call(this.http.put<void>(`${this.base}/prefs`, request)); }
  updateCurrency(currency: string) { return this.call(this.http.put<void>(`${this.base}/prefs/currency`, { currency })); }
  updateInputMode(inputMode: string) { return this.call(this.http.put<void>(`${this.base}/prefs/input-mode`, { inputMode })); }
  updateAiConfig(request: { apiKey?: string | null; baseUrl: string | null; providerType: string | null; executionMode: string }) { return this.call(this.http.put<void>(`${this.base}/prefs/ai-config`, request)); }
  testAiConfig(request: { providerType: string; baseUrl: string; apiKey: string }) { return this.call(this.http.post<void>(`${this.base}/prefs/ai-config/test`, request)); }
  exportPrompt(request: PromptExportRequest) {
    return this.call(this.http.post<PromptExportResponse>(`${this.base}/prompts/export`, request));
  }
  importChatResult(request: ChatImportRequest) {
    return this.call(this.http.post<ChatImportResponse>(`${this.base}/chat-results/import`, request));
  }
  buildPathPrompt(request: { topic: string; description?: string; domain: string; capabilities: string[] }) {
    return this.call(this.http.post<PromptExportResponse>(`${this.base}/prompts/paths/build`, request));
  }
  buildSubjectPrompt(pathId: Uuid) {
    return this.call(this.http.get<PromptExportResponse>(`${this.base}/prompts/paths/${encodeURIComponent(pathId)}/subjects`));
  }
  buildSectionPrompt(subjectId: Uuid) {
    return this.call(this.http.get<PromptExportResponse>(`${this.base}/prompts/subjects/${encodeURIComponent(subjectId)}/sections`));
  }
  refresh() {
    return this.call(this.http.post<void>(`${this.base}/auth/refresh`, null));
  }
  logout() {
    return this.call(this.http.post<void>(`${this.base}/auth/logout`, null));
  }
  paths() { return this.call(this.http.get<PathResponse[]>(`${this.base}/curriculum/paths`)); }
  importPath(request: PathRequest) {
    return this.call(this.http.post<PathResponse>(`${this.base}/paths/import`, request));
  }
  importSubjects(pathId: Uuid, request: BuilderSubjectRequest[]) {
    return this.call(this.http.post<SubjectResponse[]>(`${this.base}/paths/${encodeURIComponent(pathId)}/subjects/import`, request));
  }
  importSections(subjectId: Uuid, request: BuilderSectionRequest[]) {
    return this.call(this.http.post<SectionResponse[]>(`${this.base}/subjects/${encodeURIComponent(subjectId)}/sections/import`, request));
  }
  subjects() { return this.call(this.http.get<SubjectResponse[]>(`${this.base}/curriculum/subjects`)); }
  createSubject(pathCode: string, request: SubjectRequest) {
    return this.call(this.http.post<SubjectResponse>(`${this.base}/curriculum/subjects/${encodeURIComponent(pathCode)}`, request));
  }
  updateSubject(subjectId: Uuid, request: SubjectRequest) {
    return this.call(this.http.patch<SubjectResponse>(`${this.base}/curriculum/subjects/${encodeURIComponent(subjectId)}`, request));
  }
  sections(subjectId: Uuid) {
    return this.call(this.http.get<SectionResponse[]>(`${this.base}/curriculum/subjects/${encodeURIComponent(subjectId)}/sections`));
  }
  subjectVerification(subjectId: Uuid) {
    return this.call(this.http.get<SubjectResponse>(`${this.base}/subjects/${encodeURIComponent(subjectId)}/verification`));
  }
  subjectAttempts(subjectId: Uuid) {
    return this.call(this.http.get<SubjectAttemptResponse[]>(`${this.base}/subjects/${encodeURIComponent(subjectId)}/attempts`));
  }
  generateSubjectAttempt(subjectId: Uuid, type: 'quiz' | 'boss-fight') {
    return this.call(this.http.post<SubjectAttemptResponse>(`${this.base}/subjects/${encodeURIComponent(subjectId)}/${type}`, {}));
  }
  submitSubjectAttempt(attemptId: Uuid, resultLine: string) {
    return this.call(this.http.post<SubjectAttemptResponse>(`${this.base}/subjects/attempts/${encodeURIComponent(attemptId)}/submit`, { resultLine }));
  }
  subjectAudio(subjectId: Uuid) {
    return this.call(this.http.get<SubjectAudioResponse>(`${this.base}/subjects/${encodeURIComponent(subjectId)}/audio`));
  }
  verifySubjectAudio(subjectId: Uuid, transcript: string) {
    return this.call(this.http.post<SubjectAudioResponse>(`${this.base}/subjects/${encodeURIComponent(subjectId)}/audio`, { transcript }));
  }
  createSection(subjectId: Uuid, request: SectionRequest) {
    return this.call(this.http.post<SectionResponse>(`${this.base}/curriculum/subjects/${encodeURIComponent(subjectId)}/sections`, request));
  }
  updateSection(sectionId: Uuid, request: SectionRequest) {
    return this.call(this.http.patch<SectionResponse>(`${this.base}/curriculum/sections/${encodeURIComponent(sectionId)}`, request));
  }
  importPack(sectionId: Uuid, content: string) {
    return this.call(this.http.post<SourcePackResponse>(`${this.base}/sections/${encodeURIComponent(sectionId)}/packs/import`, { content }));
  }
  packs(sectionId: Uuid) { return this.call(this.http.get<SourcePackResponse[]>(`${this.base}/sections/${encodeURIComponent(sectionId)}/packs`)); }
  verifiedSkills() { return this.call(this.http.get<CareerSkillResponse[]>(`${this.base}/career-sheet/skills`)); }
  // Provisional dashboard contract: the backend returns a JSON string of roles / a JSON number for salary.
  generateCareerRoles() { return this.call(this.http.post<string>(`${this.base}/career-sheet/roles/generate`, {})); }
  calculateSalary(currency: string) { return this.call(this.http.post<number>(`${this.base}/career-sheet/salary/calculate`, { currency })); }
  certificates() { return this.call(this.http.get<CertificateResponse[]>(`${this.base}/certificates`)); }
  certificateEvidence() { return this.call(this.http.get<CertificateResponse[]>(`${this.base}/certificates/evidence`)); }
  submitCertificate(request: CertificateSubmissionRequest) { return this.call(this.http.post<CertificateResponse>(`${this.base}/certificates`, request)); }
  verifyCertificate(id: Uuid) { return this.call(this.http.post<CertificateResponse>(`${this.base}/certificates/${encodeURIComponent(id)}/verify`, {})); }
  revokeCertificate(id: Uuid) { return this.call(this.http.post<CertificateResponse>(`${this.base}/certificates/${encodeURIComponent(id)}/revoke`, {})); }
  syncStatuses() { return this.call(this.http.get<PortfolioSyncStatusResponse[]>(`${this.base}/portfolio-sync/status`)); }
  dueEncounters() { return this.call(this.http.get<EncounterResponse[]>(`${this.base}/encounters/due`)); }
  jobCheck(request: JobCheckRequest) { return this.call(this.http.post<JobCheckResponse>(`${this.base}/job-check`, request)); }
  latestJobCheck() { return this.call(this.http.get<JobCheckResponse | null>(`${this.base}/job-check/latest`)); }
  changeEncounter(id: Uuid, state: 'BLOCKED' | 'SNOOZED') {
    return this.call(this.http.post<EncounterResponse>(`${this.base}/encounters/${encodeURIComponent(id)}/${state}`, {}));
  }
  submitEncounter(id: Uuid, chatLog: string) {
    return this.call(this.http.post<EncounterSubmitResponse>(`${this.base}/encounters/${encodeURIComponent(id)}/submit`, { chatLog }));
  }
  generateAttempt(sectionId: Uuid, type: 'quiz' | 'boss-fight') {
    return this.call(this.http.post<GeneratedAttemptResponse>(`${this.base}/sections/${encodeURIComponent(sectionId)}/${type}`, {}));
  }
  submitAttempt(attemptId: Uuid, resultLine: string) {
    return this.call(this.http.post<GeneratedAttemptResponse>(`${this.base}/sections/attempts/${encodeURIComponent(attemptId)}/submit`, { resultLine }));
  }
  attempts(sectionId: Uuid) { return this.call(this.http.get<GeneratedAttemptResponse[]>(`${this.base}/sections/${encodeURIComponent(sectionId)}/attempts`)); }
  proof(sectionId: Uuid) { return this.call(this.http.get<VerificationResponse>(`${this.base}/sections/${encodeURIComponent(sectionId)}/proof`)); }
  checkProof(sectionId: Uuid, request: ProofRequest) { return this.call(this.http.post<VerificationResponse>(`${this.base}/sections/${encodeURIComponent(sectionId)}/proof`, request)); }
  reflection(id: Uuid) { return this.call(this.http.get<ReflectionResponse>(`${this.base}/verifications/${encodeURIComponent(id)}/reflection`)); }
  submitReflection(id: Uuid, result: string) { return this.call(this.http.post<ReflectionResponse>(`${this.base}/verifications/${encodeURIComponent(id)}/reflection`, { result })); }
  semiFinal(id: Uuid) { return this.call(this.http.get<SemiFinalResponse>(`${this.base}/subjects/${encodeURIComponent(id)}/semi-final`)); }
  startSemiFinal(id: Uuid) { return this.call(this.http.post<SemiFinalResponse>(`${this.base}/subjects/${encodeURIComponent(id)}/semi-final`, {})); }
  semiFinalPhase(id: Uuid, phase: OperationPhase, evidence: string) { return this.call(this.http.put<SemiFinalResponse>(`${this.base}/subjects/${encodeURIComponent(id)}/semi-final/phases`, { phase, evidence })); }
  evaluateSemiFinal(id: Uuid) { return this.call(this.http.post<SemiFinalResponse>(`${this.base}/subjects/${encodeURIComponent(id)}/semi-final/evaluate`, {})); }
  ravenCore() { return this.call(this.http.get<RavenCoreResponse>(`${this.base}/raven-core`)); }
  startRavenCore() { return this.call(this.http.post<RavenCoreResponse>(`${this.base}/raven-core`, {})); }
  ravenCorePhase(phase: OperationPhase, evidence: string) { return this.call(this.http.put<RavenCoreResponse>(`${this.base}/raven-core/phases`, { phase, evidence })); }
  evaluateRavenCore() { return this.call(this.http.post<RavenCoreResponse>(`${this.base}/raven-core/evaluate`, {})); }
  audio(sectionId: Uuid) { return this.call(this.http.get<AudioVerificationResponse>(`${this.base}/sections/${encodeURIComponent(sectionId)}/audio`)); }
  verifyAudio(sectionId: Uuid, transcript: string) {
    return this.call(this.http.post<AudioVerificationResponse>(`${this.base}/sections/${encodeURIComponent(sectionId)}/audio`, { transcript }));
  }
  completePenaltyLab(sectionId: Uuid) {
    return this.call(this.http.post<AudioVerificationResponse>(`${this.base}/sections/${encodeURIComponent(sectionId)}/audio/penalty-lab`, {}));
  }
}