import { Routes } from '@angular/router';
import { SubjectLibraryView } from '../../features/subject-library/subject-library.component';
import { SubjectsView } from '../../features/subject-library/subjects-view.component';
import { SectionsView } from '../../features/subject-library/sections-view.component';
import { BuilderView } from '../../features/builder/builder.component';
import { TerminalShell } from '../../layout/terminal-shell';
import { WorkspaceView } from '../../layout/workspace-view';
import { authGuard, guestGuard } from '../auth/auth.guard';
import { Dashboard } from '../../features/dashboard/dashboard.component';
import { SectionView } from '../../features/section/section.component';
import { CareerView } from '../../features/career/career.component';
import { CertificateView } from '../../features/certificates/certificates.component';
import { EncounterView } from '../../features/encounters/encounters.component';
import { JobCheckView } from '../../features/job-check/job-check.component';
import { LoginView } from '../../features/login/login.component';
import { RavenCoreView } from '../../features/raven-core/raven-core.component';
import { SysPrefsView } from '../../features/sys-prefs/sys-prefs.component';
import { AmbushLockdown } from '../../features/ambush-lockdown/ambush-lockdown.component';
import { ambushLockGuard } from '../encounter/ambush-lock.guard';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], component: LoginView },
  { path: 'ambush-lockdown', canActivate: [authGuard], component: AmbushLockdown },
  {
    path: '',
    component: TerminalShell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', canActivate: [authGuard, ambushLockGuard], component: Dashboard },
      { path: 'builder', canActivate: [authGuard, ambushLockGuard], component: BuilderView },
      { path: 'subjects', canActivate: [authGuard, ambushLockGuard], component: SubjectLibraryView },
      { path: 'subjects/:pathCode', canActivate: [authGuard, ambushLockGuard], component: SubjectsView },
      { path: 'subjects/:pathCode/:subjectId', canActivate: [authGuard, ambushLockGuard], component: SectionsView },
      { path: 'sections/:sectionId', canActivate: [authGuard, ambushLockGuard], component: SectionView },
      { path: 'career-sheet', canActivate: [authGuard, ambushLockGuard], component: CareerView },
      { path: 'certificates', canActivate: [authGuard, ambushLockGuard], component: CertificateView },
      { path: 'encounters', canActivate: [authGuard], component: EncounterView },
      { path: 'job-check', canActivate: [authGuard, ambushLockGuard], component: JobCheckView },
      { path: 'raven-core', canActivate: [authGuard, ambushLockGuard], component: RavenCoreView },
      { path: 'settings', canActivate: [authGuard, ambushLockGuard], component: SysPrefsView },
      { path: '**', canActivate: [authGuard, ambushLockGuard], component: WorkspaceView, data: { title: 'Command not found', description: 'This address does not match a workspace view.' } },
    ],
  },
];