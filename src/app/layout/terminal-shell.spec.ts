import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AotrApi } from '../core/api/aotr-api';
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
});