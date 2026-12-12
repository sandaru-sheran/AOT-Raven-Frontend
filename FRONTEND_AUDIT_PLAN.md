# ZERO UI/CSS MODIFICATIONS

Do not modify `.css`, `styles.css`, Tailwind/utility classes, HTML layout structures, visual styling, colors, borders, spacing, themes, or responsive classes. In HTML, change only functional Angular bindings or data interpolation; never change the DOM hierarchy or styling classes.

# Frontend Functional Audit Plan

## Scope and execution rules

- Discovery source: `src/app/core/routing/app.routes.ts` only; route names below reflect that file, not an inspection of component implementations.
- Phase 1 stops after this plan. Do not inspect deep component files or begin Task 1 until the user explicitly approves.
- In Phase 2, execute **one numbered task per approval**. Read only the files needed for that task, including its component TS/HTML and directly relevant services, models, and tests. Preserve all existing user changes. Do not read the entire repository at once.
- For each task, inspect inputs, controls, submissions, state, parameters, service wiring, error handling, and backend-dependent mock/local data where applicable. Fix functional defects without changing the UI. Use an existing service where appropriate; for unavailable backend endpoints, provide a safe frontend fallback and a clear `// TODO: Connect to backend API` comment.
- For each newly identified required REST endpoint, add a nonduplicate entry in `BACKEND_CHANGES_REQUIRED.md` using the requested endpoint/method/auth/description/request/response format; preserve existing notes. If no endpoint is required, record that fact.
- Validate the task's affected code with the applicable tests/build where possible. After **each single task**, mark it `[COMPLETED]`, record the actual logic fixes and backend endpoint entries (or none) beneath it, and stop with: “Shall I proceed to the next task?”
- Route coverage below includes the routes, redirects, guards, shell, and fallback directly visible in the routing file. Additional dependencies are inspected only when required by the current task.

## Sequential tasks (all pending approval)

1. [COMPLETED] **Login:** `/login` (`LoginView`, `guestGuard`). Audit login form/control bindings, submission, auth-service integration, state, validation, and navigation.
2. [COMPLETED] **Ambush lockdown:** `/ambush-lockdown` (`AmbushLockdown`, `authGuard`). Audit lockdown actions, state and service wiring; check interactions with `ambushLockGuard` only as needed.
3. [COMPLETED] **Dashboard:** `/dashboard` (`Dashboard`). Audit actions, displayed data, service calls, mock feeds, and authenticated navigation.
4. [COMPLETED] **Builder:** `/builder` (`BuilderView`). Audit inputs, generation actions, state, and persistence/service integration.
5. [COMPLETED] **Subject library:** `/subjects` (`SubjectLibraryView`). Audit browsing, filters, controls, and subject data retrieval.
6. [COMPLETED] **Subjects by path:** `/subjects/:pathCode` (`SubjectsView`). Audit path parameter handling, controls, state, and subject retrieval.
7. [COMPLETED] **Sections by subject:** `/subjects/:pathCode/:subjectId` (`SectionsView`). Audit both parameters, controls, section retrieval, and navigation.
8. [COMPLETED] **Individual section:** `/sections/:sectionId` (`SectionView`). Audit section parameter, interactive controls, state, and service integration.
9. [COMPLETED] **Career sheet:** `/career-sheet` (`CareerView`). Audit editable fields, calculations, save/load actions, and backend-dependent data.
10. [COMPLETED] **Certificates:** `/certificates` (`CertificateView`). Audit controls, certificate data, and issue/update workflows if present.
11. [COMPLETED] **Encounters:** `/encounters` (`EncounterView`). Audit controls, encounter state, service integration, and auth-dependent behavior.
12. [COMPLETED] **Job check:** `/job-check` (`JobCheckView`). Audit inputs, calculation/submission actions, validation, and backend integration.
13. [COMPLETED] **Raven core:** `/raven-core` (`RavenCoreView`). Audit interactive controls, state updates, and data/service dependencies.
14. [COMPLETED] **Settings:** `/settings` (`SysPrefsView`). Audit preference inputs, save/load/reset behavior, and persistence.
15. [COMPLETED] **Shared terminal routing:** root redirect `/` → `/dashboard`, `TerminalShell`, and wildcard `WorkspaceView`. Audit shell controls, navigation, fallback behavior, and cross-route state without duplicating completed feature tasks.
16. [COMPLETED] **Shared route guards:** `authGuard`, `guestGuard`, and `ambushLockGuard` as referenced by the routes. Audit authorization/redirect logic across routes and service dependencies not already resolved in earlier tasks.

## Task completion log

### Task 1 — Login (`/login`) [COMPLETED]

- Corrected terminal input locking during boot/auth, rejected empty credentials and invalid registration emails, and preserved password whitespace. Cleared cached identity when returning to the initial prompt.
- Kept the prompt locked until authenticated session hydration and dashboard navigation; recovered on hydration or navigation failure. Cancelled pending auth subscriptions and delayed navigation when the view is destroyed.
- Added focused login and registration HTTP tests to `src/app/features/login.spec.ts`. Development build and test TypeScript compilation passed; browser tests could not finish within the execution tool's 30-second timeout.
- Backend endpoints: **none newly required**. Login already uses `POST /api/v1/auth/login`, registration uses `POST /api/v1/auth/register`, boot uses `GET /api/v1/health`, and session hydration uses `GET /api/v1/auth/me`; all four are already listed in `BACKEND_CHANGES_REQUIRED.md` §6. No duplicate endpoint entries added.

### Task 2 — Ambush lockdown (`/ambush-lockdown`) [COMPLETED]

- Made encounter loading and failures explicit; an unavailable API no longer silently unlocks the guard or leaves the page indefinitely loading. Redirects to the dashboard if there is no active encounter, and clears stale encounter state on refresh failure.
- Uses the server's deadline and remaining attempts when supplied instead of resetting a local 25-minute clock and two attempts. Prevents duplicate submissions, keeps failed transcripts for retry, handles clipboard failures, cancels requests and timer on destruction, and only clears the lockdown when the returned encounter state is resolved.
- Added four focused Chrome Headless tests. Test TypeScript compilation, development build, and focused browser tests passed.
- Backend endpoints: **none newly required**. Recorded response-field and ownership requirements for existing `GET /api/v1/encounters/due`, `POST /api/v1/encounters/{id}/submit`, and `POST /api/v1/prompts/export` in `BACKEND_CHANGES_REQUIRED.md` §6. Until the server supplies `deadlineAt` and `attemptsLeft` on the due response, the view displays unknown values rather than fabricated ones.

### Task 3 — Dashboard (`/dashboard`) [COMPLETED]

- Removed the preview-path fallback from authenticated overview counts and links: empty curriculum responses now show no paths rather than presenting mock data as learner progress. On retry, cleared stale overview data; section reads now fail individually, preserving other sections' progress while leaving incomplete progress unknown.
- Currency changes cancel in-flight salary calculations and clear stale estimate/error state. Validated role and salary responses, retained prior results on failures, disabled the currency selector during initial loading, and cancelled pending requests on view destruction. Existing navigation to the Path Library and source-backed job-check currency disclosure remain unchanged.
- Added five focused dashboard browser tests. Test TypeScript compilation, development build, and focused Chrome Headless tests passed.
- Backend endpoints: **two newly documented provisional contracts** in `BACKEND_CHANGES_REQUIRED.md` §5 Task 3: authenticated `POST /api/v1/career-sheet/roles/generate` (`{}` → JSON string) and `POST /api/v1/career-sheet/salary/calculate` (`{currency}` → JSON number). These already have typed frontend methods, but backend availability is unverified; the UI reports errors rather than fabricating results. All dashboard reads use existing documented endpoints. Copy Prompt needs no backend endpoint.

### Task 4 — Builder (`/builder`) [COMPLETED]

- Connected the existing Path, Subject, and Section manual-entry forms to the typed structured-import API methods. Subject save resolves the entered parent Path code to its ID before importing; missing parents and API failures leave drafts intact and display errors. Form actions prevent duplicate requests, cancel pending subscriptions on destruction, and validate required Section names and safe HTTP(S) resource URLs. No generation or JSON import controls exist in this view; none were added under the zero-UI-change rule.
- Focused Builder Chrome Headless tests: 10 passed; test TypeScript compilation and development build passed. No CSS, layout, or styling classes were changed. Existing explanatory copy about backend limitations was preserved verbatim under the HTML functional-binding-only restriction and may be outdated if imports become available.
- Backend endpoints: **none newly required**. The pre-existing structured-import contracts `POST /api/v1/paths/import`, `POST /api/v1/paths/{pathId}/subjects/import`, and `POST /api/v1/subjects/{subjectId}/sections/import` are already documented in `BACKEND_CHANGES_REQUIRED.md` §3; deployment/availability remains unverified. Failed or unavailable imports are reported rather than fabricated.

### Task 5 — Subject library (`/subjects`) [COMPLETED]

- Removed mock data fallbacks so empty API responses show "No learning paths available yet" instead of fabricated preview paths with fake progress. Replaced `forkJoin` for section loading with individual requests so partial failures preserve successful section data, with a `sectionError` signal to display error messages. Fixed loading state to remain visible while sections are being fetched, only clearing when all section requests complete. Simplified `displayPaths()` and `learningPaths()` to use real API data directly without mock merging logic.
- Added five focused Chrome Headless tests: empty API shows no mock data, section error preservation, loading state during section fetch, real data display without mock merging, and outside subjects with correct router links. All 7 tests pass; TypeScript compilation succeeds.
- Backend endpoints: **none newly required**. Subject library uses existing documented endpoints `GET /api/v1/paths`, `GET /api/v1/subjects`, `GET /api/v1/subjects/{id}/sections`, and `GET /api/v1/skills/verified`. Failed or unavailable endpoints display error messages rather than fabricating data.
- Quick recheck: corrected section-request subscription ownership so pending requests are cancelled when the view is destroyed or reloaded. Added a cancellation regression test; all 8 focused Chrome Headless tests, test TypeScript compilation, and development build passed. No new backend endpoints or UI/CSS changes.

### Task 6 — Subjects by path (`/subjects/:pathCode`) [COMPLETED]

- Subscribed to path parameter changes, reset stale state and cancelled prior requests on navigation and destruction. Removed preview paths, subjects and mock subject metadata: missing paths and empty API results now show their existing empty/not-found messages without fabricated curriculum data.
- Waits for all section requests before hiding the loading state; reports individual failures while preserving successful sections. Subject section links now respect the server's unlock/clearance fields instead of always permitting progression; existing subject-card demo verification remains explicitly local and does not grant server clearance.
- Added six focused Chrome Headless tests covering real data and links, empty/missing paths, partial section failures, parameter changes and cancellation. All six pass; test TypeScript compilation and development build pass. No CSS, styling classes or visual layout changes.
- Backend endpoints: **none newly required**. Uses already documented authenticated `GET /api/v1/curriculum/paths`, `GET /api/v1/curriculum/subjects`, and `GET /api/v1/curriculum/subjects/{subjectId}/sections` from `BACKEND_CHANGES_REQUIRED.md` §1. No duplicate entries added.

### Task 7 — Sections by subject (`/subjects/:pathCode/:subjectId`) [COMPLETED]

- Removed preview paths, subjects, and mock-section fallbacks; missing or mismatched path/subject parameters and empty curriculum responses now show the existing not-found or empty states instead of fabricated lessons. Excluded subjects marked `OUTSIDE` from this path-scoped view and sections belonging to another subject from the section response.
- Subscribed to both route parameters, reset stale subject/section state and cancelled outstanding reads on route changes and destruction. Kept the loading indicator active until the sections request finishes, retained server-provided section order, and updated the back link and section-card path code when navigating between subjects.
- Added seven focused Chrome Headless regression tests; all seven passed. Test TypeScript compilation and development build passed. No CSS, styling classes, or layout structures were modified.
- Backend endpoints: **none newly required**. Uses already documented authenticated `GET /api/v1/curriculum/paths`, `GET /api/v1/curriculum/subjects`, and `GET /api/v1/curriculum/subjects/{subjectId}/sections` in `BACKEND_CHANGES_REQUIRED.md` §1; no duplicate entries added. Shared section-card verification controls remain outside this route-level task.

### Task 8 — Individual section (`/sections/:sectionId`) [COMPLETED]

- Cancelled pending reads and mutations when the section parameter changes or the view is destroyed; reset section-specific evidence, forms, loading flags, workflow messages and busy state to prevent stale cross-section results. Restored the current saved Source Pack on load and retired prior revisions locally after a successful import.
- Prevented duplicate or premature submissions while attempts/proof are loading; restricted result and reflection submission to valid server-returned states, validated proof inputs and GitHub repository URLs, and refreshed authoritative proof after reflection. Preserved missing-proof/audio handling while showing other read failures. HTML changes were limited to functional Angular bindings; no CSS, styling classes or layout structures changed.
- Seven focused Chrome Headless tests passed; spec TypeScript compilation and the development build passed. `git diff --check` passed.
- Backend endpoints: **none newly required**. Existing section Pack, attempt, audio, proof, reflection and prompt-export APIs cover this workflow; no duplicate backend handoff entry added.

### Task 9 — Career sheet (`/career-sheet`) [COMPLETED]

- Kept verified, non-baseline skills available when optional curriculum descriptions or latest job-check reads fail; a failed authoritative skills read still reports an error and supports retry. Cancelled pending reads on retry and view destruction, and cleared stale skill selection and salary while reloading.
- Only shows a source-backed salary for a checked, non-manual job result with a positive posting count, HTTP(S) source URL, source date, and nonempty salary. Existing tier/path controls and skill inspection remain read-only; this route has no editable fields, save action, or calculation controls. No HTML, CSS, styling classes, or layout changes.
- Five focused Chrome Headless tests passed; test TypeScript compilation, development build, and `git diff --check` passed.
- Backend endpoints: **none newly required**. Uses existing documented authenticated `GET /api/v1/career-sheet/skills`, `GET /api/v1/curriculum/paths`, `GET /api/v1/curriculum/subjects`, and `GET /api/v1/job-check/latest` contracts. No duplicate handoff entry added; role/salary generation remains on the Dashboard under the previously documented provisional contracts.

### Task 10 — Certificates (`/certificates`) [COMPLETED]

- Cancelled in-flight certificate reads on retry and destruction, rejected malformed list responses with a retryable error, and only exposed absolute HTTP(S) evidence links. Kept the server-provided verification state and empty state authoritative; no certificate issue, verify, revoke, or edit controls exist on this read-only route.
- Added five focused Chrome Headless tests covering evidence display, empty and error states, retries, safe links, and request cancellation. All five passed; test TypeScript compilation, development build, and `git diff --check` passed. HTML changes were limited to a functional link binding; no CSS, styling classes, or layout structures changed.
- Backend endpoints: **none newly required**. Uses the already documented authenticated, owner-scoped `GET /api/v1/certificates/evidence` in `BACKEND_CHANGES_REQUIRED.md` §5. Certificate mutations remain separate, already documented author/operator workflows; no duplicate endpoint entry added.

### Task 11 — Encounters (`/encounters`) [COMPLETED]

- Cancelled pending reads on retry, mutation and destruction, and pending mutations on destruction. Cleared stale rows during reloads and rejected malformed due-list responses instead of showing a false empty state. Suppression now requires a loaded, server-reported `DUE` encounter; duplicate actions and retry during mutations are blocked.
- Only treats a mutation as successful when the server confirms the requested encounter ID and state; empty, mismatched, and failed responses preserve the row and report an error. A confirmed suppression refreshes the authoritative due list. HTML changes were limited to functional disabled bindings; no CSS, layout or styling classes changed.
- Seven focused Chrome Headless tests, test TypeScript compilation, development build, and encounter-file `git diff --check` passed. An additional combined run passed the encounter tests but had one unrelated existing Section Pack assertion failure in `src/app/features/features.spec.ts:205`; that test was not changed in this task.
- Backend endpoints: **none newly required**. Uses existing authenticated `GET /api/v1/encounters/due` and `POST /api/v1/encounters/{id}/{BLOCKED|SNOOZED}` listed in `BACKEND_CHANGES_REQUIRED.md` §6; server ownership and state enforcement remain authoritative. No duplicate backend entry added.

### Task 12 — Job check (`/job-check`) [COMPLETED]

- Validated a real HTTP(S) posting URL, nonfuture calendar date, confidence, optional explicit salary and its currency/period before submission; normalized the submitted posting without estimating salary or bypassing the server's seven-day cooldown. Manual override remains an explicit user choice.
- Cancelled the initial latest-result read when submitting and all pending reads/mutations on destruction; prevented duplicate checks, rejected malformed or empty server confirmations, and retained the last confirmed result on failed submissions.
- Six focused Chrome Headless tests, test TypeScript compilation, development build, and Job Check diff check passed. No HTML, CSS, styling classes, or layout structures were changed.
- Backend endpoints: **none newly required**. Uses existing authenticated `GET /api/v1/job-check/latest` and `POST /api/v1/job-check` in `BACKEND_CHANGES_REQUIRED.md` §6; the server remains responsible for source verification, cooldown enforcement, and owner-scoped results. No duplicate entry added.

### Task 13 — Raven core (`/raven-core`) [COMPLETED]

- Fixed the shared operation controller used by Raven Core: only a missing server operation permits starting; other failed, empty, or malformed reads cannot be mistaken for eligibility. Phase saves require nonempty bounded evidence and confirmation for the same operation and phase; other unsaved drafts remain intact. Evaluation requires six distinct, nonempty server-saved phases and a matching operation confirmation. Cleared operations cannot be edited or reevaluated; pending reads and mutations are cancelled on retry or destruction.
- Seven focused Chrome Headless tests passed; spec TypeScript compilation, development build, and operation-file diff check passed. HTML changes were limited to functional disabled bindings; no CSS, styling classes, or layout structures changed.
- Backend endpoints: **none newly required**. Uses the existing authenticated `GET/POST /api/v1/raven-core`, `PUT /api/v1/raven-core/phases`, and `POST /api/v1/raven-core/evaluate` listed in `BACKEND_CHANGES_REQUIRED.md` §6. Eligibility, evidence, evaluation and token remain server-authoritative; no duplicate endpoint entry added.

### Task 14 — Settings (`/settings`) [COMPLETED]

- Blocked AI configuration edits and actions until the server preferences load successfully, rejecting empty or malformed responses rather than guessing whether a key exists. Preserved the saved provider selection when rendering asynchronously and cancelled outstanding reads and writes on destruction.
- Allowed provider/base-URL changes without replacing an existing secret; retained the key draft until a save succeeds, prevented duplicate mutations, and validated HTTP(S) base URLs and provider selections. Theme changes still persist locally through the existing theme service; the model input remains explicitly unsupported by the server, and this route has no reset action. HTML changes were limited to functional disabled bindings; no CSS, styling classes or layout structures changed.
- Twelve focused Chrome Headless tests, test TypeScript compilation, development build, and settings-file diff check passed.
- Backend endpoints: **none newly required**. Uses the existing authenticated `GET/PUT /api/v1/prefs` and `PUT /api/v1/prefs/ai-config` listed in `BACKEND_CHANGES_REQUIRED.md` §6; no duplicate endpoint entry added. Configuration-only saves omit `apiKey` to preserve the stored secret, while explicit deletion sends `apiKey: null`. Backend support for this omission-versus-null distinction must be confirmed.

### Task 15 — Shared terminal routing (`/`, shell and wildcard) [COMPLETED]

- Protected the unknown-route fallback with the same authentication and lockdown guards as ordinary workspace routes. The root redirect and existing fallback navigation remain unchanged; guard implementations are reserved for Task 16.
- Cancelled shell router-event and pending CLI command subscriptions on destruction and superseded commands, cleared stale output while a new command runs, and handled command errors. Removed the unsafe CLI chat-import request, which guessed both prompt type and target ID even though the command registry does not currently implement an import command; the shell now reports that this action is unavailable through the CLI. No HTML, CSS, styling classes or layout structures were changed.
- Updated the routing regression test to expect the authoritative empty-subject state rather than the preview subject removed in Task 7. All 11 focused Chrome Headless tests, test TypeScript compilation, development build, and affected-file diff check passed.
- Backend endpoints: **none newly required**. No new backend handoff entry; the unused CLI import path no longer sends fabricated target information.

### Task 16 — Shared route guards [COMPLETED]

- Redirected signed-in users who visit `/login` directly to the active lockdown when one exists, rather than allowing a dashboard redirect to determine their destination. Guests still reach login without a lockdown request; `authGuard` still blocks unauthenticated protected routes.
- A failed lockdown check now redirects protected workspace and signed-in login navigation to the authenticated `/encounters` recovery route instead of rejecting navigation or granting access. `/encounters` and `/ambush-lockdown` remain exempt from the lockdown guard, preventing redirect loops. These frontend guards are navigation checks, not server authorization.
- Added seven focused guard regression tests. All 28 combined guard, auth-boundary, and routing Chrome Headless tests passed; test TypeScript compilation and development build passed. No HTML, CSS, layout or styling changes.
- Backend endpoints: **none newly required**. Guard checks use the existing authenticated `GET /api/v1/prefs`, `GET /api/v1/career-sheet/skills`, and `GET /api/v1/encounters/due` contracts in `BACKEND_CHANGES_REQUIRED.md`; no duplicate handoff entry added.