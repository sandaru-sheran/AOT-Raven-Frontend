import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { EncounterLockdownService } from './encounter-lockdown.service';

export const ambushLockGuard: CanActivateFn = () => {
  const lockdown = inject(EncounterLockdownService);
  const router = inject(Router);
  return lockdown.refresh().pipe(
    map(locked => locked ? router.createUrlTree(['/ambush-lockdown']) : true),
    // An unavailable lockdown check must not grant access to protected workspace routes.
    catchError(() => of(router.createUrlTree(['/encounters']))),
  );
};
