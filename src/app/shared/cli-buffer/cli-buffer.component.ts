import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-cli-buffer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="buffer" aria-label="CLI multiline paste buffer">
      <header><strong>GNU nano — {{ target || 'external-result' }}</strong><span>Ctrl+S save · Esc cancel</span></header>
      <textarea #editor [(ngModel)]="content" (keydown)="onKeyDown($event)"
        (input)="preview.emit(content)" autofocus spellcheck="false"
        aria-label="Paste external chatbot history"></textarea>
      @if (detectedLine) { <p class="detected">DETECTED: {{ detectedLine }}</p> }
      <div class="actions">
        <button type="button" (click)="save()">[ Ctrl+S ] SUBMIT</button>
        <button type="button" (click)="cancel()">[ Esc ] CANCEL</button>
      </div>
    </section>
  `,
  styles: [`
    .buffer { position: fixed; inset: 12% 8% 10%; z-index: 20; display: grid; grid-template-rows: auto 1fr auto; gap: .6rem; padding: .8rem; background: rgb(var(--bg-color-rgb)); border: 1px solid rgb(var(--prompt-rgb)); box-shadow: 0 0 0 100vmax rgb(var(--bg-color-rgb) / .86); }
    header, .actions { display: flex; justify-content: space-between; gap: 1rem; color: rgb(var(--prompt-rgb)); font: .78rem var(--terminal-font-family); }
    header span { color: rgb(var(--sys-rgb)); }
    textarea { width: 100%; resize: none; background: transparent; color: rgb(var(--output-rgb)); border: 1px solid rgb(var(--border-rgb)); padding: .8rem; }
    .detected { margin: 0; color: rgb(var(--prompt-rgb)); font-size: .78rem; }
    button { color: rgb(var(--prompt-rgb)); background: transparent; border: 1px solid rgb(var(--border-rgb)); }
  `],
})
export class CliBufferComponent {
  @Input() target = '';
  @Input() content = '';
  @Output() readonly submitted = new EventEmitter<string>();
  @Output() readonly cancelled = new EventEmitter<void>();
  @Output() readonly preview = new EventEmitter<string>();

  get detectedLine(): string {
    return this.content.split(/\r?\n/).find(line =>
      /^(AOTR-PACK v1|AUDIO RESULT:|QUIZ RESULT:|BOSS RESULT:|REFLECTION RESULT:|PENALTY RESULT:|BOUNTY RESULT:|ENCOUNTER RESULT:|SEMI-FINAL CLEARED:|RAVEN CORE OPERATION CLEARED:)/.test(line.trim())
    )?.trim() || '';
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.ctrlKey && event.key.toLowerCase() === 's') { event.preventDefault(); this.save(); }
    if (event.key === 'Escape') { event.preventDefault(); this.cancel(); }
    if (event.key === ':' && this.content.endsWith(':q!')) { event.preventDefault(); this.cancel(); }
    if (event.key === 'Enter' && this.content.endsWith(':wq')) { event.preventDefault(); this.save(); }
  }

  save(): void { this.submitted.emit(this.content); }
  cancel(): void { this.cancelled.emit(); }
}
