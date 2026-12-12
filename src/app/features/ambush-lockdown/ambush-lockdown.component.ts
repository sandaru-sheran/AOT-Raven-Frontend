import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AotrApi } from '../../core/api/aotr-api';
import { EncounterLockdownService } from '../../core/encounter/encounter-lockdown.service';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-ambush-lockdown',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ambush-lockdown.component.html',
  styleUrl: './ambush-lockdown.component.css'
})
export class AmbushLockdown implements OnInit {
  private readonly api = inject(AotrApi);
  private readonly lockdown = inject(EncounterLockdownService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly encounter = this.lockdown.active;
  protected readonly currentEncounter = () => this.loading() || (this.error() && !this.encounterLoaded()) ? null : this.encounter();
  private readonly encounterLoaded = signal(false);
  protected readonly attemptsLeft = signal<number | null>(null);
  protected readonly secondsRemaining = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly copying = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected chatLog = '';
  private timer?: ReturnType<typeof setInterval>;
  constructor() { this.destroyRef.onDestroy(() => { if (this.timer) clearInterval(this.timer); }); }

  protected minutes(): string { return this.secondsRemaining() === null ? '--' : String(Math.floor(this.secondsRemaining()! / 60)).padStart(2, '0'); }
  protected seconds(): string { return this.secondsRemaining() === null ? '--' : String(this.secondsRemaining()! % 60).padStart(2, '0'); }
  ngOnInit(): void { this.load(); }
  private load(): void {
    this.loading.set(true); this.error.set('');
    this.encounterLoaded.set(false);
    this.lockdown.refresh().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: locked => {
        this.loading.set(false);
        if (!locked) { void this.router.navigateByUrl('/dashboard').catch(() => this.error.set('Unable to return to the dashboard.')); return; }
        const target = this.encounter();
        this.encounterLoaded.set(true);
        this.attemptsLeft.set(target?.attemptsLeft ?? null);
        this.startTimer(target?.deadlineAt);
      },
      error: error => { this.loading.set(false); this.attemptsLeft.set(null); this.secondsRemaining.set(null); this.error.set(failureMessage(error)); },
    });
  }
  private startTimer(deadlineAt?: string | null): void {
    if (this.timer) clearInterval(this.timer);
    const deadline = deadlineAt ? Date.parse(deadlineAt) : NaN;
    if (!Number.isFinite(deadline)) { this.secondsRemaining.set(null); return; }
    const update = () => this.secondsRemaining.set(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    update();
    this.timer = setInterval(update, 1000);
  }
  protected copyPrompt(): void {
    const target = this.encounter();
    if (!target || this.copying()) return;
    this.copying.set(true); this.error.set(''); this.message.set('');
    this.api.exportPrompt({ promptType: 'encounter', targetId: target.id }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: async result => {
        try { await navigator.clipboard.writeText(result.content); if (!this.destroyRef.destroyed) this.message.set('Ambush Prompt Pack copied.'); }
        catch { if (!this.destroyRef.destroyed) this.error.set('Clipboard access is unavailable.'); }
        finally { if (!this.destroyRef.destroyed) this.copying.set(false); }
      },
      error: error => { this.error.set(failureMessage(error)); this.copying.set(false); },
    });
  }
  protected submit(): void {
    const target = this.encounter();
    const chatLog = this.chatLog.trim();
    if (!target || this.busy() || !chatLog || this.attemptsLeft() === 0) return;
    this.busy.set(true); this.error.set(''); this.message.set('');
    this.api.submitEncounter(target.id, chatLog).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.attemptsLeft.set(result.attemptsLeft);
        if (result.state !== 'DUE' && result.state !== 'IN_PROGRESS') {
          this.lockdown.clear();
          this.chatLog = '';
          this.message.set(result.result === 'INTEGRITY_VERIFIED' ? 'INTEGRITY VERIFIED. Navigation unlocked.' : 'Encounter resolved. Navigation unlocked.');
          void this.router.navigateByUrl('/dashboard').catch(() => this.error.set('Unable to return to the dashboard.'));
        } else {
          this.message.set(`Result rejected. ${result.attemptsLeft} attempts remain.`);
        }
      },
      error: error => { this.error.set(failureMessage(error)); this.busy.set(false); },
      complete: () => this.busy.set(false),
    });
  }
}
