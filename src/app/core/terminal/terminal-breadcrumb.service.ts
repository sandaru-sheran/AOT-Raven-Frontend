import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TerminalBreadcrumbService {
  private readonly workspace = signal('dashboard');

  readonly prompt = signal('root@raven:~/dashboard$');

  setWorkspace(path: string): void {
    this.workspace.set(this.cleanPath(path));
    this.refreshPrompt();
  }

  setLibrary(pathCode?: string | null, subjectName?: string | null): void {
    const segments = ['library', pathCode, subjectName]
      .filter((segment): segment is string => !!segment?.trim())
      .map(segment => this.cleanSegment(segment));
    this.workspace.set(segments.join('/'));
    this.refreshPrompt();
  }

  private refreshPrompt(): void {
    this.prompt.set(`root@raven:~/${this.workspace()}$`);
  }

  private cleanPath(path: string): string {
    return path
      .split('/')
      .map(segment => this.cleanSegment(segment))
      .filter(Boolean)
      .join('/') || 'dashboard';
  }

  private cleanSegment(value: string): string {
    return value
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'workspace';
  }
}