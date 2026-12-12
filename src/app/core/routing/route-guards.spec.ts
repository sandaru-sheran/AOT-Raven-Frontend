import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { authGuard, guestGuard } from '../auth/auth.guard';
import { ambushLockGuard } from '../encounter/ambush-lock.guard';
import { Session } from '../auth/session';
import { EncounterLockdownService } from '../encounter/encounter-lockdown.service';
import { routes } from './app.routes';

describe('Shared route guards', () => {
  let signedIn: boolean;
  let refresh: jasmine.Spy;

  beforeEach(() => {
    signedIn = false;
    refresh = jasmine.createSpy('refresh').and.returnValue(of(false));
    TestBed.configureTestingModule({ providers: [
      provideRouter(routes),
      { provide: Session, useValue: { signedIn: () => signedIn } },
      { provide: EncounterLockdownService, useValue: { refresh } },
    ] });
  });

  async function navigate(url: string): Promise<string> {
    await TestBed.inject(Router).navigateByUrl(url);
    return TestBed.inject(Router).url;
  }

  it('allows guests to login without checking encounters and redirects protected routes to login', async () => {
    // Guard results are exercised through the router without initializing the login component.
    const result = TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
    expect(result).toBeTrue();
    expect(refresh).not.toHaveBeenCalled();
    expect(await navigate('/dashboard')).toBe('/login');
    expect(refresh).not.toHaveBeenCalled();
  });

  it('redirects signed-in login requests to the dashboard when there is no lockdown', async () => {
    signedIn = true;
    expect(await navigate('/login')).toBe('/dashboard');
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('redirects signed-in login requests directly to the active lockdown', async () => {
    signedIn = true;
    refresh.and.returnValue(of(true));
    expect(await navigate('/login')).toBe('/ambush-lockdown');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('redirects locked workspace routes, including the fallback, to the lockdown', async () => {
    signedIn = true;
    refresh.and.returnValue(of(true));
    expect(await navigate('/not-a-command')).toBe('/ambush-lockdown');
  });

  it('keeps the encounter recovery route available when a workspace check fails', async () => {
    signedIn = true;
    refresh.and.returnValue(throwError(() => new Error('unavailable')));
    expect(await navigate('/dashboard')).toBe('/encounters');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('keeps the encounter recovery route available when a signed-in login check fails', async () => {
    signedIn = true;
    refresh.and.returnValue(throwError(() => new Error('unavailable')));
    expect(await navigate('/login')).toBe('/encounters');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('does not invoke the lockdown check for encounters or the lockdown page', async () => {
    signedIn = true;
    const shell = routes.find(route => route.path === '')!;
    expect(shell.children!.find(route => route.path === 'encounters')!.canActivate).toEqual([authGuard]);
    expect(routes.find(route => route.path === 'ambush-lockdown')!.canActivate).toEqual([authGuard]);
    expect(TestBed.runInInjectionContext(() => authGuard({} as never, {} as never))).toBeTrue();
    expect(shell.children!.find(route => route.path === 'dashboard')!.canActivate).toEqual([authGuard, ambushLockGuard]);
    expect(refresh).not.toHaveBeenCalled();
  });
});