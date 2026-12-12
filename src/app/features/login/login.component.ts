import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom, Subscription } from 'rxjs';
import { Session } from '../../core/auth/session';
import { AotrApi } from '../../core/api/aotr-api';
import { ApiFailure } from '../../core/api/api-error';
import { LayoutMode, ThemePreset, ThemeService, TitleStyle } from '../../core/theme/theme.service';

interface TermLine {
  prompt?: string;
  text: string;
  type: 'sys' | 'ok' | 'err' | 'out' | 'cmd';
  tag?: string;
  message?: string;
  value?: string;
}

type CliState = 'INIT' | 'LOGIN_USER' | 'LOGIN_PASS' | 'REG_USER' | 'REG_EMAIL' | 'REG_PASS';

interface TitleConfig {
  titleText: string;
  titleSub: string;
  titleFontSize: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginView implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly themes = inject(ThemeService);
  private readonly http = inject(HttpClient);

  @ViewChild('cliInput') cliInput?: ElementRef<HTMLInputElement>;
  @ViewChild('historyList') historyList?: ElementRef<HTMLDivElement>;

  readonly history = signal<TermLine[]>([]);
  readonly booting = signal<boolean>(true);
  readonly busy = signal<boolean>(false);
  readonly state = signal<CliState>('INIT');
  readonly promptPrefix = signal<string>('root@raven:~$');
  readonly settingsUnlocked = signal<boolean>(false);
  readonly settingsOpen = signal<boolean>(false);
  readonly layout = this.themes.layout;
  readonly palette = this.themes.preset;
  readonly titleStyle = this.themes.titleStyle;
  readonly titleConfig = signal<TitleConfig>({ titleText: 'ASCENDANT', titleSub: 'OF THE RAVEN', titleFontSize: '3rem' });

  currentCommand = '';
  private usernameCache = '';
  private emailCache = '';
  private readonly pendingRequests = new Subscription();
  private titleRequest?: Subscription;
  private redirectTimer?: ReturnType<typeof setTimeout>;
  private destroyed = false;
  private diagnosticsRunning = false;

  readonly asciiBanner = [
    ' █████╗ ███████╗ ██████╗███████╗███╗   ██╗██████╗  █████╗ ███╗   ██╗████████╗',
    '██╔══██╗██╔════╝██╔════╝██╔════╝████╗  ██║██╔══██╗██╔══██╗████╗  ██║╚══██╔══╝',
    '███████║███████╗██║     █████╗  ██╔██╗ ██║██║  ██║███████║██╔██╗ ██║   ██║',
    '██╔══██║╚════██║██║     ██╔══╝  ██║╚██╗██║██║  ██║██╔══██║██║╚██╗██║   ██║',
    '██║  ██║███████║╚██████╗███████╗██║ ╚████║██████╔╝██║  ██║██║ ╚████║   ██║',
    '╚═╝  ╚═╝╚══════╝ ╚═════╝╚══════╝╚═╝  ╚═══╝╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═══╝   ╚═╝'
  ].join('\n');

  readonly landingBanner = [
    '    ___                             __            __',
    '   /   |  _____________  ____  ____/ /___ _____  / /_',
    '  / /| | / ___/ ___/ _ \/ __ \/ __  / __ `/ __ \/ __/',
    ' / ___ |(__  ) /__/  __/ / / / /_/ / /_/ / / / / /_',
    '/_/  |_/____/\___/\___/_/ /_/\__,_/\__,_/_/ /_/\__/'
  ].join('\n');

  async ngOnInit(): Promise<void> {
    this.titleRequest = this.http.get<TitleConfig>('assets/theme.config.json').subscribe({
      next: config => this.titleConfig.set(config),
      error: error => console.error('Unable to load title configuration.', error),
    });
    await this.runBootDiagnostics();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.pendingRequests.unsubscribe();
    this.titleRequest?.unsubscribe();
    if (this.redirectTimer) clearTimeout(this.redirectTimer);
  }

  isPasswordInput(): boolean {
    return this.state() === 'LOGIN_PASS' || this.state() === 'REG_PASS';
  }

  focusInput(): void {
    setTimeout(() => this.cliInput?.nativeElement.focus(), 0);
  }

  onInputKeyDown(event: KeyboardEvent): void {
    if (!event.ctrlKey || event.key.toLowerCase() !== 'c' || this.busy() || this.booting()) return;

    event.preventDefault();
    event.stopPropagation();
    this.currentCommand = '';
    this.resetPrompt('^C');
    this.focusInput();
  }

  private print(text: string, type: TermLine['type'] = 'out', prompt?: string): void {
    this.history.update(list => [...list, { text, type, prompt }]);
    this.scrollToBottom();
  }

  private printDiagnostic(tag: string, message: string, value: string, type: TermLine['type']): void {
    this.history.update(list => [...list, { text: '', type, tag, message, value }]);
    this.scrollToBottom();
  }

  private scrollToBottom(): void {
    if (this.booting()) return;
    setTimeout(() => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      if (this.historyList) {
        this.historyList.nativeElement.scrollTop = this.historyList.nativeElement.scrollHeight;
      }
    }, 15);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async runBootDiagnostics(): Promise<void> {
    if (this.destroyed || this.busy() || this.diagnosticsRunning) return;
    this.diagnosticsRunning = true;
    this.booting.set(true);
    this.history.set([]);
    const t0 = performance.now();
    let apiUp = false;
    let version = '1.0.0';
    let latency = 'OFFLINE';

    try {
      const health = await firstValueFrom(this.api.health());
      if (this.destroyed) return;
      apiUp = health?.status === 'UP';
      version = health?.version || '1.0.0';
      latency = `${Math.max(1, Math.round(performance.now() - t0))}ms`;
    } catch {
      if (this.destroyed) return;
      apiUp = false;
    }

    await this.sleep(300);
    if (this.destroyed) return;
    this.print(`ASCENDANT_OS v${version}-raven`, 'sys');
    await this.sleep(400);
    if (this.destroyed) return;
    this.print('Initializing diagnostics & server checks...', 'sys');
    await this.sleep(600);
    if (this.destroyed) return;

    this.printDiagnostic(apiUp ? '[  OK  ]' : '[ FAIL ]', 'Auth & REST Gateway (/api/v1/health)', latency, apiUp ? 'ok' : 'err');
    await this.sleep(400);
    if (this.destroyed) return;
    this.printDiagnostic(apiUp ? '[  OK  ]' : '[ INFO ]', 'Core Data Nodes (MySQL 8.0 / Flyway V1-V11)', apiUp ? 'ONLINE' : 'UNVERIFIED', apiUp ? 'ok' : 'sys');
    await this.sleep(500);
    if (this.destroyed) return;
    this.printDiagnostic('[ INFO ]', 'Level 1 Baseline Vault: secure, unverified', 'LOCKED', 'sys');
    await this.sleep(400);
    if (this.destroyed) return;

    // Check for existing session via HttpOnly cookie
    if (apiUp) {
      try {
        const hydrated = await firstValueFrom(this.session.hydrate());
        if (this.destroyed) return;
        if (hydrated && this.session.signedIn()) {
          this.print(`Session restored. Welcome, ${this.session.email}. Redirecting to /dashboard...`, 'ok');
          this.booting.set(false);
          this.busy.set(true);
          this.scheduleRedirect();
          this.diagnosticsRunning = false;
          return;
        }
      } catch {
        if (this.destroyed) return;
        // No valid session cookie — proceed to login prompt
      }
    }

    this.print("Identity interface secured. Type 'login', 'register', or 'help'.", 'sys');

    this.booting.set(false);
    this.diagnosticsRunning = false;
    this.focusInput();
  }

  async onEnter(): Promise<void> {
    if (this.booting() || this.busy()) return;
    const raw = this.isPasswordInput() ? this.currentCommand : this.currentCommand.trim();
    this.currentCommand = '';

    this.print(this.isPasswordInput() ? '*'.repeat(raw.length) : raw, 'cmd', this.promptPrefix());

    if (!raw && this.state() === 'INIT') return;

    switch (this.state()) {
      case 'INIT':
        await this.handleInitCommand(raw);
        break;

      case 'LOGIN_USER':
        if (raw.toLowerCase() === 'cancel') {
          this.resetPrompt('Login aborted.');
          return;
        }
        if (!raw) {
          this.print('Username cannot be empty.', 'err');
          return;
        }
        this.usernameCache = raw;
        this.state.set('LOGIN_PASS');
        this.promptPrefix.set('password:');
        break;

      case 'LOGIN_PASS':
        if (!raw.trim()) {
          this.print('Password cannot be empty.', 'err');
          return;
        }
        this.executeLogin(this.usernameCache, raw);
        break;

      case 'REG_USER':
        if (raw.toLowerCase() === 'cancel') {
          this.resetPrompt('Registration aborted.');
          return;
        }
        if (raw.length < 3) {
          this.print('Username must be at least 3 characters.', 'err');
          return;
        }
        this.usernameCache = raw;
        this.state.set('REG_EMAIL');
        this.promptPrefix.set('email:');
        break;

      case 'REG_EMAIL':
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
          this.print('Enter a valid email address.', 'err');
          return;
        }
        this.emailCache = raw;
        this.state.set('REG_PASS');
        this.promptPrefix.set('password:');
        break;

      case 'REG_PASS':
        if (!raw.trim()) {
          this.print('Password cannot be empty.', 'err');
          return;
        }
        this.executeRegister(this.usernameCache, this.emailCache, raw);
        break;
    }
    this.focusInput();
  }

  private async handleInitCommand(raw: string): Promise<void> {
    const cmd = raw.toLowerCase();
    if (cmd === 'help') {
      this.print('Available Commands:', 'out');
      this.print('  login            - Authenticate into the system dashboard (POST /api/v1/auth/login)', 'out');
      this.print('  register         - Create a Level 1 Initiate account (POST /api/v1/auth/register)', 'out');
      this.print('  status           - View Level 1 baseline verification rules', 'out');
      this.print('  health           - Check REST gateway health and latency', 'out');
      this.print('  theme <name>     - Apply a theme preset', 'out');
      this.print('  title <style>    - Set ascii, logo, or text title', 'out');
      this.print('  settings         - Unlock the terminal visual configuration panel', 'out');
      this.print('  clear            - Clear terminal output', 'out');
      return;
    }
    if (cmd === 'health') { await this.runBootDiagnostics(); return; }
    if (cmd.startsWith('theme ')) {
      const name = cmd.slice(6).trim() as ThemePreset;
      if (['raven', 'original', 'phosphor', 'ascendant', 'matrix', 'neon', 'crimson', 'outrun', 'ice', 'custom'].includes(name)) {
        this.themes.setPreset(name); this.print(`Theme applied: ${name}`, 'ok');
      } else this.print('Unknown theme preset.', 'err');
      return;
    }
    if (cmd.startsWith('title ')) {
      const title = cmd.slice(6).trim() as TitleStyle;
      if (['ascii', 'logo', 'text'].includes(title)) { this.themes.setTitleStyle(title); this.print(`Title style applied: ${title}`, 'ok'); }
      else this.print('Title must be ascii, logo, or text.', 'err');
      return;
    }
    if (cmd === 'login') {
      this.state.set('LOGIN_USER');
      this.promptPrefix.set('username:');
      return;
    }
    if (cmd === 'register') {
      this.state.set('REG_USER');
      this.promptPrefix.set('new username:');
      return;
    }
    if (cmd === 'status') {
      this.print('STATUS: LEVEL 1 (UNVERIFIED BASELINE)', 'sys');
      this.print('Verified Skills: 0 (Authenticate via "login" to sync with /api/v1/career-sheet/skills)', 'out');
      return;
    }
    if (cmd === 'settings') {
      this.settingsUnlocked.set(true);
      this.print('Settings unlocked. Click [ ⚙ ] in the top-right corner.', 'ok');
      return;
    }
    if (cmd === 'settings lock') {
      this.settingsOpen.set(false);
      this.settingsUnlocked.set(false);
      this.print('Settings locked.', 'ok');
      return;
    }
    if (cmd === 'clear') {
      this.history.set([]);
      return;
    }
    this.print(`Command not found: ${raw}. Type 'help' for available commands.`, 'err');
  }

  private executeLogin(username: string, password: string): void {
    this.busy.set(true);
    this.print('Authenticating via POST /api/v1/auth/login...', 'sys');
    const request = this.api.login(username, password).subscribe({
      next: () => this.hydrateAndRedirect(username),
      error: (err: unknown) => {
        const msg = err instanceof ApiFailure ? err.message : 'Invalid credentials.';
        this.print(`ACCESS DENIED: ${msg}`, 'err');
        this.resetPrompt();
        this.busy.set(false);
      },
    });
    this.pendingRequests.add(request);
  }

  private executeRegister(username: string, email: string, password: string): void {
    this.busy.set(true);
    this.print('Provisioning Level 1 account via POST /api/v1/auth/register...', 'sys');
    const request = this.api.register(username, email, password).subscribe({
      next: () => this.hydrateAndRedirect(username),
      error: (err: unknown) => {
        const msg = err instanceof ApiFailure ? err.message : 'Registration failed.';
        this.print(`REGISTRATION FAILED: ${msg}`, 'err');
        this.resetPrompt();
        this.busy.set(false);
      },
    });
    this.pendingRequests.add(request);
  }

  private hydrateAndRedirect(username: string): void {
    const request = this.session.hydrate().subscribe({
      next: (hydrated: boolean) => {
        if (hydrated && this.session.signedIn()) {
          const email = this.session.email ?? username;
          this.print(`ACCESS GRANTED. Welcome, ${email}. Redirecting to /dashboard...`, 'ok');
          this.scheduleRedirect();
        } else {
          this.print('Session hydration failed. Please try again.', 'err');
          this.resetPrompt();
          this.busy.set(false);
        }
      },
      error: () => {
        this.print('Session hydration failed. Please try again.', 'err');
        this.resetPrompt();
        this.busy.set(false);
      },
    });
    this.pendingRequests.add(request);
  }

  private scheduleRedirect(): void {
    if (this.destroyed) return;
    this.redirectTimer = setTimeout(() => {
      this.redirectTimer = undefined;
      void this.router.navigateByUrl('/dashboard').then(navigated => {
        if (!navigated && !this.destroyed) {
          this.busy.set(false);
          this.resetPrompt('Unable to open the dashboard. Please try again.');
        }
      }).catch(() => {
        if (!this.destroyed) {
          this.busy.set(false);
          this.resetPrompt('Unable to open the dashboard. Please try again.');
        }
      });
    }, 500);
  }

  private resetPrompt(notice?: string): void {
    if (notice) this.print(notice, 'sys');
    this.state.set('INIT');
    this.promptPrefix.set('root@raven:~$');
    this.usernameCache = '';
    this.emailCache = '';
  }

  setLayout(l: LayoutMode): void { this.themes.setLayout(l); }

  applyPalette(p: string): void { this.themes.setPreset(p as ThemePreset); }
}
