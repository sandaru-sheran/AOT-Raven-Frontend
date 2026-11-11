import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

export type InputMode = 'MOUSE_ENABLED' | 'KEYBOARD_ONLY';

@Injectable({ providedIn: 'root' })
export class InputModeService {
  private readonly document = inject(DOCUMENT);
  readonly mode = signal<InputMode>((localStorage.getItem('aotr-input-mode') as InputMode) || 'MOUSE_ENABLED');
  readonly lockdownNotice = signal(false);

  constructor() { this.apply(this.mode()); }

  setMode(mode: InputMode, showNotice = false): void {
    this.mode.set(mode);
    localStorage.setItem('aotr-input-mode', mode);
    this.apply(mode);
    if (showNotice) this.lockdownNotice.set(true);
  }

  emergencyMouseUnlock(): void { this.setMode('MOUSE_ENABLED'); }
  dismissNotice(): void { this.lockdownNotice.set(false); }

  private apply(mode: InputMode): void {
    const keyboardOnly = mode === 'KEYBOARD_ONLY' &&
      this.document.defaultView?.matchMedia?.('(pointer: fine)').matches;
    this.document.documentElement.classList.toggle('keyboard-only', !!keyboardOnly);
  }
}
