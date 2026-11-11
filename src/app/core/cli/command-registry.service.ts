import { Injectable, inject } from '@angular/core';
import { map, Observable, of } from 'rxjs';
import { Session } from '../auth/session';

export interface CommandContext {
  name: string;
  args: string[];
  raw: string;
}

export interface CommandResult {
  output: string;
  ok: boolean;
  openBuffer?: boolean;
}

export type CommandHandler = (context: CommandContext) => Observable<CommandResult>;

const COMMAND_NAMES = [
  'pwd', 'ls', 'cat', 'cd', 'grep', 'whoami', 'history', 'clear', 'man', 'help',
  'continue', 'path', 'subject', 'section', 'pack', 'prompt-pack', 'chat-import',
  'import', 'boss', 'quiz', 'audio', 'proof', 'reflect', 'career', 'job-check',
  'cert', 'encounter', 'video', 'prefs', 'phase', 'logout',
];

const FILES = [
  'drwxr-xr-x [VERIFIED] 01 paths',
  'drwxr-xr-x [VERIFIED] 02 subjects',
  '-r-------- [LOCKED] 03 career',
  '-r-------- [LOCKED] 04 chat-log',
  '-r-------- [LOCKED] 05 facts',
  '-r-------- [LOCKED] 06 lore',
  '-r-------- [LOCKED] 07 rubric',
  '-r-------- [LOCKED] 08 sources',
];

@Injectable({ providedIn: 'root' })
export class CommandRegistry {
  private readonly session = inject(Session);
  private readonly handlers = new Map<string, CommandHandler>();
  private workingDirectory = '/home/raven/paths/ai';
  private readonly commandHistory: string[] = [];

  constructor() {
    for (const name of COMMAND_NAMES) {
      this.register(name, context => of({
        ok: false,
        output: `${context.name}: workflow is available in the workspace; this CLI action is not implemented. Use the navigation links or the corresponding workspace controls.`,
      }));
    }
    this.register('pwd', () => of({ ok: true, output: this.workingDirectory }));
    this.register('ls', context => of({ ok: true, output: this.list(context.args.includes('-la') || context.args.includes('-l')) }));
    this.register('cd', context => of(this.changeDirectory(context.args[0])));
    this.register('whoami', () => of({ ok: true, output: 'raven-initiate (Level 1 baseline)' }));
    this.register('history', () => of({ ok: true, output: this.commandHistory.map((command, i) => `${i + 1}  ${command}`).join('\n') || '(history empty)' }));
    this.register('clear', () => of({ ok: true, output: '' }));
    this.register('help', () => of({ ok: true, output: 'pwd  ls [-la]  cd <path|..|~>  cat <file>  grep <pattern>  whoami  history  clear  man <cmd>\nNavigation: Alt+1..6 · Ctrl+K focus · Tab complete · Up/Down history\nWorkflow commands are not implemented in the CLI; use workspace controls.' }));
    this.register('man', context => of({
      ok: context.args.length > 0,
      output: context.args.length > 0 ? `${context.args[0]} — AOTR Linux CLI command` : 'man: command name required',
    }));
    this.register('cat', context => of(this.cat(context.args[0])));
    this.register('grep', context => of(this.grep(context.args.join(' '))));
    this.register('logout', () => this.session.logout().pipe(
      map(() => ({ ok: true, output: 'Session cleared. Redirecting to login...' })),
    ));
  }

  register(name: string, handler: CommandHandler): void {
    this.handlers.set(name.toLowerCase(), handler);
  }

  has(name: string): boolean { return this.handlers.has(name.toLowerCase()); }
  names(): string[] { return [...this.handlers.keys()].sort(); }
  remember(raw: string): void { if (raw) this.commandHistory.push(raw); }
  history(): readonly string[] { return [...this.commandHistory]; }
  execute(context: CommandContext): Observable<CommandResult> {
    const handler = this.handlers.get(context.name.toLowerCase());
    return handler ? handler(context) : of({ ok: false, output: `Command not found: ${context.name}` });
  }

  private list(long: boolean): string {
    return long ? FILES.join('\n') : FILES.map((entry, index) => `[${index + 1}] ${entry.split(' ').slice(-1)[0]}`).join('  ');
  }

  private changeDirectory(path?: string): CommandResult {
    if (!path || path === '~') this.workingDirectory = '/home/raven';
    else if (path === '..') this.workingDirectory = this.workingDirectory.substring(0, this.workingDirectory.lastIndexOf('/')) || '/';
    else if (path === '-') return { ok: false, output: 'cd: previous directory is not available' };
    else if (path.startsWith('/')) this.workingDirectory = path;
    else this.workingDirectory = `${this.workingDirectory}/${path}`.replace(/\/+/g, '/');
    return { ok: true, output: this.workingDirectory };
  }

  private cat(file?: string): CommandResult {
    if (!file) return { ok: false, output: 'cat: file operand required' };
    const known = ['career', 'chat-log', 'facts', 'lore', 'rubric', 'sources', 'pack', 'paths'];
    return known.includes(file) ? { ok: true, output: `${file}: available through the authenticated workspace` } :
      { ok: false, output: `cat: ${file}: not found` };
  }

  private grep(pattern: string): CommandResult {
    if (!pattern) return { ok: false, output: 'grep: pattern required' };
    const matches = FILES.filter(entry => entry.toLowerCase().includes(pattern.toLowerCase()));
    return { ok: true, output: matches.join('\n') || '(no matches)' };
  }
}
