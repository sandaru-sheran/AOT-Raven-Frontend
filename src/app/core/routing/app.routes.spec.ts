import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { Session } from '../auth/session';
import { AotrApi } from '../api/aotr-api';
import { of } from 'rxjs';

describe('Workspace routes', () => {
  beforeEach(() => TestBed.configureTestingModule({
    providers: [provideRouter(routes), {
      provide: Session, useValue: { signedIn: () => true },
    }, { provide: AotrApi, useValue: {
      paths: () => of([]), subjects: () => of([]), sections: () => of([]), preferences: () => of({}),
      buildPathPrompt: () => of({ promptType: 'PATH', targetId: 'path', content: 'prompt' }),
      buildSubjectPrompt: () => of({ promptType: 'SUBJECT', targetId: 'path', content: 'prompt' }),
      buildSectionPrompt: () => of({ promptType: 'SECTION', targetId: 'subject', content: 'prompt' }),
      importPath: () => of({ id: 'p', code: 'AI', displayName: 'AI' }), importSubjects: () => of([]), importSections: () => of([]),
      verifiedSkills: () => of([]), dueEncounters: () => of([]), certificates: () => of([]), audio: () => of(null),
      packs: () => of([]), attempts: () => of([]), proof: () => of(null), semiFinal: () => of(null),
      subjectAttempts: () => of([]), subjectAudio: () => of({ subjectId: '', passed: false, resultLine: null }),
      subjectVerification: () => of({ id: '', verification: null }),
      syncStatuses: () => of([]), certificateEvidence: () => of([]), latestJobCheck: () => of(null),
    } }],
  }));

  it('redirects to the dashboard and renders it inside the terminal shell', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    expect(TestBed.inject(Router).url).toBe('/dashboard');
    expect(harness.routeNativeElement?.textContent).toContain('root@raven:~/dashboard$');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Overview');
    expect(harness.routeNativeElement?.querySelector('nav[aria-label="Primary navigation"]')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('nav a.active')?.textContent?.trim()).toBe('[DASHBOARD]');
    expect(harness.routeNativeElement?.querySelector('a.skip')?.getAttribute('href')).toBe('#workspace');
  });

  it('renders a clear unknown-route message and way back', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/not-a-command');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Command not found');
    expect(harness.routeNativeElement?.querySelector('a[href="/dashboard"]')).not.toBeNull();
  });

  it('protects the wildcard with the same guards as workspace routes', () => {
    const shell = routes.find(route => route.component?.name === 'TerminalShell');
    const dashboard = shell?.children?.find(route => route.path === 'dashboard');
    const fallback = shell?.children?.find(route => route.path === '**');
    expect(fallback?.canActivate).toEqual(dashboard?.canActivate);
  });

  it('opens The Forge from the primary navigation', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/builder');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('The Forge');
    expect(harness.routeNativeElement?.querySelector('nav a.active')?.textContent?.trim()).toBe('[THE FORGE]');
    expect(harness.routeNativeElement?.querySelectorAll('main form').length).toBe(0);
    const pathButton = harness.routeNativeElement?.querySelector('button[aria-controls="forge-path-content"]') as HTMLButtonElement;
    expect(pathButton.getAttribute('aria-expanded')).toBe('false');
    pathButton.click();
    harness.detectChanges();
    expect(pathButton.getAttribute('aria-expanded')).toBe('true');
    expect(harness.routeNativeElement?.querySelectorAll('main form').length).toBe(1);
    expect(harness.routeNativeElement?.textContent).toContain('root@raven:~/the-forge$');
  });

  it('keeps the Library and section routes distinct', async () => {
    const harness = await RouterTestingHarness.create();
    for (const [url, title] of [
      ['/subjects', 'Path Library'], ['/sections/456', 'Section operation'],
      ['/career-sheet', 'Loadout'], ['/certificates', 'Certificate evidence'],
      ['/encounters', 'Due encounters'], ['/job-check', 'Safety Floor'], ['/settings', 'System Preferences'],
    ]) {
      await harness.navigateByUrl(url);
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe(title);
    }
    await harness.navigateByUrl('/career-sheet');
    expect(harness.routeNativeElement?.querySelector('nav a.active')?.textContent?.trim()).toBe('[LOADOUT]');
    expect(harness.routeNativeElement?.textContent).toContain('root@raven:~/loadout$');
  });

  it('routes Path and Subject details to the dedicated views', async () => {
    const harness = await RouterTestingHarness.create();
    for (const [url, title] of [['/subjects/AI', 'AI subjects'], ['/subjects/AI/preview-ml', 'Subject sections']]) {
      await harness.navigateByUrl(url);
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe(title);
    }
  });
});