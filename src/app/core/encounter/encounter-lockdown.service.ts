import { Injectable, inject, signal } from '@angular/core';
import { forkJoin, map, of, catchError, Observable } from 'rxjs';
import { AotrApi } from '../api/aotr-api';
import { EncounterResponse } from '../../shared/models/api.models';

@Injectable({ providedIn: 'root' })
export class EncounterLockdownService {
  private readonly api = inject(AotrApi);
  readonly active = signal<EncounterResponse | null>(null);

  refresh(): Observable<boolean> {
    const api = this.api as AotrApi & { preferences?: () => Observable<{ encounterPreference?: string }> };
    if (typeof api.preferences !== 'function') return of(false);
    return forkJoin({ preferences: api.preferences(), skills: this.api.verifiedSkills(), encounters: this.api.dueEncounters() }).pipe(
      map(({ preferences, skills, encounters }) => {
        const eligible = preferences.encounterPreference !== 'BLOCKED' &&
          skills.some(skill => skill.verified && !skill.lockedBaseline);
        const encounter = eligible ? encounters.find(item => item.state === 'DUE' || item.state === 'IN_PROGRESS') || null : null;
        this.active.set(encounter);
        return !!encounter;
      }),
      catchError(() => { this.active.set(null); return of(false); }),
    );
  }

  clear(): void { this.active.set(null); }
}
