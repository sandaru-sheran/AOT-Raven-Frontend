import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
export class AmbushLockdown implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  private readonly lockdown = inject(EncounterLockdownService);
  protected readonly encounter = this.lockdown.active;
  protected readonly attemptsLeft = signal(2);
  protected readonly secondsRemaining = signal(25 * 60);
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected chatLog = '';
  private timer?: ReturnType<typeof setInterval>;

  protected minutes(): string { return String(Math.floor(this.secondsRemaining() / 60)).padStart(2, '0'); }
  protected seconds(): string { return String(this.secondsRemaining() % 60).padStart(2, '0'); }
  ngOnInit(): void {
    this.lockdown.refresh().subscribe();
    this.timer = setInterval(() => this.secondsRemaining.update(value => Math.max(0, value - 1)), 1000);
  }
  ngOnDestroy(): void { if (this.timer) clearInterval(this.timer); }
  protected copyPrompt(): void {
    const target = this.encounter();
    if (!target) return;
    this.api.exportPrompt({ promptType: 'encounter', targetId: target.id }).subscribe({
      next: result => navigator.clipboard.writeText(result.content).then(() => this.message.set('Ambush Prompt Pack copied.')).catch(() => this.message.set('Prompt generated; clipboard unavailable.')),
      error: error => this.error.set(failureMessage(error)),
    });
  }
  protected submit(): void {
    const target = this.encounter();
    if (!target) return;
    this.busy.set(true); this.error.set('');
    this.api.submitEncounter(target.id, this.chatLog).subscribe({
      next: result => {
        this.attemptsLeft.set(result.attemptsLeft);
        this.chatLog = '';
        if (result.result === 'INTEGRITY_VERIFIED' || result.attemptsLeft <= 0) {
          this.lockdown.clear();
          this.message.set(result.result === 'INTEGRITY_VERIFIED' ? 'INTEGRITY VERIFIED. Navigation unlocked.' : 'DECAY WARNING applied. Navigation unlocked.');
        } else this.message.set(`Result rejected. ${result.attemptsLeft} attempts remain.`);
      },
      error: error => this.error.set(failureMessage(error)),
      complete: () => this.busy.set(false),
    });
  }
}
