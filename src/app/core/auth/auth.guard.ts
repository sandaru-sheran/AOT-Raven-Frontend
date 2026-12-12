import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { EncounterLockdownService } from '../encounter/encounter-lockdown.service';
import { Session } from './session';

export const authGuard: CanActivateFn = () => {
  const session = inject(Session);
  return session.signedIn() ? true : inject(Router).createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = () => {
  const session = inject(Session);
  if (!session.signedIn()) return true;
  const router = inject(Router);
  return inject(EncounterLockdownService).refresh().pipe(
    map(locked => router.createUrlTree([locked ? '/ambush-lockdown' : '/dashboard'])),
    catchError(() => of(router.createUrlTree(['/encounters']))),
  );
};