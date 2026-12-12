import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AotrApi } from '../core/api/aotr-api';
import { Subject } from 'rxjs';
import { CommandBus } from '../core/cli/command-bus.service';
import { CommandResult } from '../core/cli/command-registry.service';
import { TerminalShell } from './terminal-shell';

describe('Terminal shell keyboard navigation and CLI', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [
    provideRouter([]), { provide: AotrApi, useValue: {} },
  ] }));

  it('navigates with Alt+number and focuses the CLI with Ctrl+K', () => {
    const fixture = TestBed.createComponent(TerminalShell);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.returnValue(Promise.resolve(true));
    const shortcut = new KeyboardEvent('keydown', { key: '2', altKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(shortcut);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/subjects');
    expect(shortcut.defaultPrevented).toBeTrue();
    const input = fixture.nativeElement.querySelector('input[aria-label="Linux command"]') as HTMLInputElement;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(input);
    fixture.destroy();
  });

  it('orders primary navigation and keyboard shortcuts with Loadout before The Forge', () => {
    const fixture = TestBed.createComponent(TerminalShell);
    fixture.detectChanges();
    const links = fixture.nativeElement.querySelectorAll('nav.top-nav a:not(.brand)') as NodeListOf<HTMLAnchorElement>;
    expect(Array.from(links, link => link.textContent?.trim())).toEqual([
      '[DASHBOARD]', '[LIBRARY]', '[LOADOUT]', '[THE FORGE]', '[CERTS]', '[SYS_PREFS]',
    ]);
    const router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.returnValue(Promise.resolve(true));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '3', altKey: true, bubbles: true }));
    expect(router.navigateByUrl).toHaveBeenCalledWith('/career-sheet');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '4', altKey: true, bubbles: true }));
    expect(router.navigateByUrl).toHaveBeenCalledWith('/builder');
    fixture.destroy();
  });

  it('renders the dynamic breadcrumb prompt', () => {
    const fixture = TestBed.createComponent(TerminalShell);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('root@raven:~/dashboard$');
    fixture.destroy();
  });

  it('completes commands and recalls executed history without claiming unsupported workflows succeeded', () => {
    const fixture = TestBed.createComponent(TerminalShell);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input[aria-label="Linux command"]') as HTMLInputElement;
    input.value = 'who'; input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(input.value).toBe('whoami ');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cli-output')?.textContent).toContain('raven-initiate');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(input.value).toBe('whoami');
    input.value = 'quiz'; input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cli-output')?.textContent).toContain('not implemented');
    fixture.destroy();
  });

  it('cancels superseded and destroyed commands instead of displaying stale results', () => {
    const pending = new Subject<CommandResult>();
    const bus = jasmine.createSpyObj<CommandBus>('CommandBus', ['run', 'history']);
    bus.run.and.returnValue(pending.asObservable());
    bus.history.and.returnValue([]);
    TestBed.overrideProvider(CommandBus, { useValue: bus });
    const fixture = TestBed.createComponent(TerminalShell);
    fixture.detectChanges();
    fixture.componentInstance.command = 'logout';
    fixture.componentInstance.runCommand();
    expect(pending.observers.length).toBe(1);
    fixture.componentInstance.command = 'whoami';
    fixture.componentInstance.runCommand();
    expect(pending.observers.length).toBe(1);
    fixture.destroy();
    expect(pending.observers.length).toBe(0);
  });

  it('does not submit a CLI buffer without a supported import command and target', () => {
    const fixture = TestBed.createComponent(TerminalShell);
    fixture.detectChanges();
    fixture.componentInstance.bufferOpen = true;
    fixture.componentInstance.submitBuffer('chat transcript');
    expect(fixture.componentInstance.output).toContain('not available in the CLI');
    fixture.destroy();
  });
});