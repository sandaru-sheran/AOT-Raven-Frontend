import { Injectable, inject, signal } from '@angular/core';
import { Observable, of, map, tap } from 'rxjs';
import { CommandContext, CommandRegistry, CommandResult } from './command-registry.service';

@Injectable({ providedIn: 'root' })
export class CommandBus {
  private readonly registry = inject(CommandRegistry);
  readonly lastCommand = signal('');
  readonly output = signal<CommandResult | null>(null);
  history(): readonly string[] { return this.registry.history(); }
  completions(prefix: string): string[] {
    const value = prefix.trim().toLowerCase();
    return value && !prefix.trim().includes(' ') ? this.registry.names().filter(name => name.startsWith(value)) : [];
  }

  run(raw: string): Observable<CommandResult> {
    const trimmed = raw.trim();
    if (!trimmed) return of({ ok: true, output: '' });
    if (trimmed === 'clear') {
      this.output.set({ ok: true, output: '' });
      return of({ ok: true, output: '' });
    }
    this.registry.remember(trimmed);
    if (trimmed.includes('|')) {
      const [left, right] = trimmed.split('|', 2).map(value => value.trim());
      const [name = '', ...args] = left.split(/\s+/);
      return this.registry.execute({ name, args, raw: left }).pipe(
        map(result => {
          const pattern = right.replace(/^grep\s+/, '').trim();
          const output = result.output.split('\n').filter(line => line.toLowerCase().includes(pattern.toLowerCase())).join('\n');
          const piped = right.startsWith('grep ') && !!pattern && result.ok
            ? { ...result, output }
            : { ok: false, output: result.ok ? 'Only | grep <pattern> is supported after a successful command.' : result.output };
          this.output.set(piped);
          return piped;
        }),
      );
    }
    const [name = '', ...args] = trimmed.split(/\s+/);
    const context: CommandContext = { name, args, raw: trimmed };
    this.lastCommand.set(trimmed);
    return this.registry.execute(context).pipe(tap(result => this.output.set(result)));
  }
}
