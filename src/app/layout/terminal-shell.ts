import { CommonModule } from '@angular/common';
import { Component, DestroyRef, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { filter, Subscription } from 'rxjs';
import { CommandBus } from '../core/cli/command-bus.service';
import { CliBufferComponent } from '../shared/cli-buffer/cli-buffer.component';
import { ThemeService } from '../core/theme/theme.service';
import { TerminalBreadcrumbService } from '../core/terminal/terminal-breadcrumb.service';

@Component({
  selector: 'app-terminal-shell',
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive, RouterOutlet, CliBufferComponent],
  templateUrl: './terminal-shell.html',
  styleUrl: './terminal-shell.css',
})
export class TerminalShell {
  readonly theme = inject(ThemeService);
  readonly pages = [
    { label: 'DASHBOARD', url: '/dashboard' },
    { label: 'LIBRARY', url: '/subjects' },
    { label: 'LOADOUT', url: '/career-sheet' },
    { label: 'THE FORGE', url: '/builder' },
    { label: 'CERTS', url: '/certificates' },
    { label: 'SYS_PREFS', url: '/settings' },
  ];
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  @ViewChild('commandInput') private commandInput?: ElementRef<HTMLInputElement>;
  readonly commandBus = inject(CommandBus);
  readonly breadcrumb = inject(TerminalBreadcrumbService);
  command = '';
  output = '';
  bufferTarget = '';
  bufferOpen = false;
  private historyIndex = 0;
  private commandRequest?: Subscription;

  constructor() {
    this.updateRoutePrompt(this.router.url);
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(event => this.updateRoutePrompt(event.urlAfterRedirects));
  }

  @HostListener('document:keydown', ['$event'])
  handleShortcut(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey && event.altKey || event.metaKey) return;
    if (event.ctrlKey && event.key.toLowerCase() === 'k') {
      if (this.bufferOpen) return;
      event.preventDefault(); this.commandInput?.nativeElement.focus(); return;
    }
    if (!event.altKey || event.ctrlKey || this.bufferOpen) return;
    const index = Number(event.key) - 1;
    if (!Number.isInteger(index) || index < 0 || index >= this.pages.length) return;
    event.preventDefault();
    void this.router.navigateByUrl(this.pages[index].url);
  }

  handleCommandKey(event: KeyboardEvent): void {
    if (event.key === 'Enter') { event.preventDefault(); this.command = (event.target as HTMLInputElement).value; this.runCommand(); (event.target as HTMLInputElement).value = ''; return; }
    if (event.key === 'Tab') {
      this.command = (event.target as HTMLInputElement).value;
      const matches = this.commandBus.completions(this.command);
      if (!matches.length) return;
      event.preventDefault();
      if (matches.length === 1) { this.command = `${matches[0]} `; (event.target as HTMLInputElement).value = this.command; }
      else this.output = matches.join('  ');
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const history = this.commandBus.history();
      if (!history.length) return;
      event.preventDefault();
      this.historyIndex = Math.max(0, Math.min(history.length, this.historyIndex + (event.key === 'ArrowUp' ? -1 : 1)));
      this.command = history[this.historyIndex] ?? '';
      (event.target as HTMLInputElement).value = this.command;
    }
  }

  runCommand(): void {
    const raw = this.command.trim();
    if (!raw) return;
    this.commandRequest?.unsubscribe();
    this.output = '';
    this.commandRequest = this.commandBus.run(raw).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.bufferOpen = !!result.openBuffer;
        this.bufferTarget = '';
        this.output = result.output;
      },
      error: error => { this.output = error?.message || 'Command failed.'; },
    });
    this.command = '';
    this.historyIndex = this.commandBus.history().length;
  }

  submitBuffer(_content: string): void {
    if (!this.bufferOpen) return;
    this.output = 'Chat import is not available in the CLI; use the corresponding workspace controls.';
  }
  closeBuffer(): void {
    this.bufferOpen = false;
  }

  private updateRoutePrompt(url: string): void {
    const clean = url.split(/[?#]/)[0] || '/dashboard';
    if (clean === '/subjects') { this.breadcrumb.setLibrary(); return; }
    if (clean.startsWith('/subjects/')) { this.breadcrumb.setWorkspace('library/' + clean.slice('/subjects/'.length)); return; }
    if (clean.startsWith('/sections/')) { this.breadcrumb.setWorkspace('sections'); return; }
    const segment = clean.split('/').filter(Boolean)[0] || 'dashboard';
    const map: Record<string, string> = {
      dashboard: 'dashboard',
      builder: 'the-forge',
      'career-sheet': 'loadout',
      certificates: 'certificates',
      encounters: 'encounters',
      'job-check': 'job-check',
      'raven-core': 'raven-core',
      settings: 'settings',
    };
    this.breadcrumb.setWorkspace(map[segment] ?? 'unknown');
  }
}