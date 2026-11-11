import { Component, HostListener, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { InputModeService } from './core/input/input-mode.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  styleUrl: './app.css',
  template: `
    @if (inputMode.lockdownNotice()) {
      <div class="input-lock-banner" role="alert" (click)="inputMode.dismissNotice()">
        ROOT ACCESS GRANTED // LINUX CLI VERIFIED — POINTING DEVICE REVOKED
      </div>
    }
    <router-outlet />
  `,
})
export class App {
  protected readonly inputMode = inject(InputModeService);
  @HostListener('document:mousedown', ['$event'])
  protected blockMouse(event: MouseEvent): void {
    if (this.inputMode.mode() === 'KEYBOARD_ONLY') { event.preventDefault(); event.stopImmediatePropagation(); }
  }
  @HostListener('document:keydown', ['$event'])
  protected handleTerminalInterrupt(event: KeyboardEvent): void {
    if (!event.ctrlKey || event.key.toLowerCase() !== 'c') return;

    const target = event.target;
    if (!(target instanceof HTMLInputElement) &&
      !(target instanceof HTMLTextAreaElement) &&
      !(target instanceof HTMLSelectElement)) {
      return;
    }

    event.preventDefault();
    const form = target.form;
    if (form) {
      form.reset();
    }
    target.value = '';
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.blur();
  }
}
