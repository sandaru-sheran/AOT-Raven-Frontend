import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { ThemeService } from '../../core/theme/theme.service';
import { PreferencesResponse } from '../../shared/models/api.models';
import { SysPrefsView } from './sys-prefs.component';

describe('System Preferences', () => {
  let api: jasmine.SpyObj<AotrApi>;
  const prefs: PreferencesResponse = {
    executionMode: 'DIRECT_API', currency: 'USD', inputMode: 'MOUSE_ENABLED', speechRecognition: 'DISABLED',
    aiProviderType: 'ANTHROPIC', aiBaseUrl: 'https://example.org/v1', aiKeyConfigured: true,
  };

  beforeEach(() => {
    localStorage.removeItem('aotr-theme');
    api = jasmine.createSpyObj<AotrApi>('AotrApi', ['preferences', 'updatePreferences', 'updateAiConfig']);
    api.preferences.and.returnValue(of(prefs));
    api.updatePreferences.and.returnValue(of(void 0));
    api.updateAiConfig.and.returnValue(of(void 0));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AotrApi, useValue: api }] });
  });

  afterEach(() => localStorage.removeItem('aotr-theme'));

  it('renders the requested cards and loads only non-secret config data', () => {
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges(); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.workspace-eyebrow')?.textContent).toBe('SETTINGS / SYSTEM_PREFS');
    expect([...root.querySelectorAll('h2')].map(node => node.textContent)).toEqual(['Theme', 'AI Configuration', 'AI Management']);
    expect((root.querySelector('#ai-provider') as HTMLSelectElement).value).toBe('ANTHROPIC');
    expect((root.querySelector('#base-url') as HTMLInputElement).value).toBe('https://example.org/v1');
    expect((root.querySelector('#api-key') as HTMLInputElement).type).toBe('password');
    expect((root.querySelector('#api-key') as HTMLInputElement).value).toBe('');
    expect(root.textContent).toContain('Model selection is not yet supported');
  });

  it('applies theme selections and closes to the dashboard', () => {
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const layout = root.querySelector('#screen-theme') as HTMLSelectElement;
    layout.value = 'classic'; layout.dispatchEvent(new Event('change'));
    const palette = root.querySelector('#colour-palette') as HTMLSelectElement;
    palette.value = 'matrix'; palette.dispatchEvent(new Event('change'));
    expect(TestBed.inject(ThemeService).layout()).toBe('classic');
    expect(TestBed.inject(ThemeService).preset()).toBe('matrix');
    expect(localStorage.getItem('aotr-theme')).toContain('matrix');
    const router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    (root.querySelector('section button') as HTMLButtonElement).click();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard');
  });

  it('saves entered credentials through the API without storing the key in localStorage', () => {
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const key = root.querySelector('#api-key') as HTMLInputElement;
    key.value = 'secret-value'; key.dispatchEvent(new Event('input'));
    (root.querySelectorAll('section button')[1] as HTMLButtonElement).click(); fixture.detectChanges();
    expect(api.updateAiConfig).toHaveBeenCalledWith({ apiKey: 'secret-value', baseUrl: 'https://example.org/v1', providerType: 'ANTHROPIC', executionMode: 'DIRECT_API' });
    expect(key.value).toBe('');
    expect(root.textContent).toContain('Connection has not been tested');
    expect(JSON.stringify(localStorage)).not.toContain('secret-value');
  });

  it('pauses without deleting the key, then permanently deletes after confirmation', () => {
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const buttons = root.querySelectorAll('section button');
    (buttons[2] as HTMLButtonElement).click(); fixture.detectChanges();
    expect(api.updatePreferences).toHaveBeenCalledWith({ executionMode: 'EXTERNAL_CHATBOT_FREE' });
    expect(api.updateAiConfig).not.toHaveBeenCalled();
    const confirm = spyOn(window, 'confirm').and.returnValue(false);
    (buttons[3] as HTMLButtonElement).click();
    expect(api.updateAiConfig).not.toHaveBeenCalled();
    confirm.and.returnValue(true);
    (buttons[3] as HTMLButtonElement).click(); fixture.detectChanges();
    expect(api.updateAiConfig).toHaveBeenCalledWith({ apiKey: null, baseUrl: 'https://example.org/v1', providerType: 'ANTHROPIC', executionMode: 'EXTERNAL_CHATBOT_FREE' });
    expect((buttons[3] as HTMLButtonElement).disabled).toBeTrue();
  });

  it('does not claim save succeeded when the request fails', () => {
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges();
    const key = fixture.nativeElement.querySelector('#api-key') as HTMLInputElement;
    key.value = 'secret-value'; key.dispatchEvent(new Event('input'));
    api.updateAiConfig.and.returnValue(throwError(() => new Error('failure')));
    (fixture.nativeElement.querySelectorAll('section button')[1] as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
    expect(key.value).toBe('secret-value');
  });

  it('waits for a pause response before updating management state', () => {
    const pending = new Subject<void>();
    api.updatePreferences.and.returnValue(pending.asObservable());
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges();
    const button = fixture.nativeElement.querySelectorAll('section button')[2] as HTMLButtonElement;
    button.click(); fixture.detectChanges();
    expect(button.disabled).toBeTrue();
    expect(button.getAttribute('aria-pressed')).toBe('false');
    pending.next(); pending.complete(); fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it('blocks edits and mutations until the saved configuration loads', () => {
    const pending = new Subject<PreferencesResponse>();
    api.preferences.and.returnValue(pending.asObservable());
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect((root.querySelector('#ai-provider') as HTMLSelectElement).disabled).toBeTrue();
    expect((root.querySelector('#api-key') as HTMLInputElement).disabled).toBeTrue();
    expect((root.querySelectorAll('section button')[1] as HTMLButtonElement).disabled).toBeTrue();
    pending.next(prefs); pending.complete(); fixture.detectChanges();
    expect((root.querySelector('#ai-provider') as HTMLSelectElement).value).toBe('ANTHROPIC');
    expect((root.querySelector('#api-key') as HTMLInputElement).disabled).toBeFalse();
  });

  it('saves provider and URL changes without replacing an already saved key', () => {
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const provider = root.querySelector('#ai-provider') as HTMLSelectElement;
    provider.value = 'GEMINI'; provider.dispatchEvent(new Event('change'));
    const url = root.querySelector('#base-url') as HTMLInputElement;
    url.value = ' https://example.net/v1 '; url.dispatchEvent(new Event('input'));
    (root.querySelectorAll('section button')[1] as HTMLButtonElement).click(); fixture.detectChanges();
    expect(api.updateAiConfig).toHaveBeenCalledWith({ baseUrl: 'https://example.net/v1', providerType: 'GEMINI', executionMode: 'DIRECT_API' });
    expect((root.querySelectorAll('section button')[2] as HTMLButtonElement).disabled).toBeFalse();
    expect(root.textContent).toContain('A key is saved.');
  });

  it('rejects invalid URL schemes, credentials and empty new keys', () => {
    api.preferences.and.returnValue(of({ ...prefs, aiKeyConfigured: false }));
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const save = root.querySelectorAll('section button')[1] as HTMLButtonElement;
    save.click(); fixture.detectChanges();
    expect(api.updateAiConfig).not.toHaveBeenCalled();
    const key = root.querySelector('#api-key') as HTMLInputElement;
    key.value = 'secret'; key.dispatchEvent(new Event('input'));
    const url = root.querySelector('#base-url') as HTMLInputElement;
    for (const value of ['javascript:alert(1)', 'https://user:pass@example.org/v1', 'not-a-url']) {
      url.value = value; url.dispatchEvent(new Event('input')); save.click(); fixture.detectChanges();
      expect(api.updateAiConfig).not.toHaveBeenCalled();
    }
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('valid HTTP(S) base URL');
  });

  it('blocks duplicate mutations and retains the key draft until save succeeds', () => {
    const pending = new Subject<void>();
    api.updateAiConfig.and.returnValue(pending.asObservable());
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const key = root.querySelector('#api-key') as HTMLInputElement;
    key.value = 'secret'; key.dispatchEvent(new Event('input'));
    const save = root.querySelectorAll('section button')[1] as HTMLButtonElement;
    save.click(); fixture.detectChanges();
    expect(save.disabled).toBeTrue();
    expect(key.value).toBe('secret');
    (root.querySelectorAll('section button')[2] as HTMLButtonElement).click();
    expect(api.updateAiConfig).toHaveBeenCalledTimes(1);
    expect(api.updatePreferences).not.toHaveBeenCalled();
    pending.next(); pending.complete(); fixture.detectChanges();
    expect(key.value).toBe('');
  });

  it('does not treat missing or malformed preferences as an empty saved configuration', () => {
    api.preferences.and.returnValue(of(null as unknown as PreferencesResponse));
    const fixture = TestBed.createComponent(SysPrefsView); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('could not be loaded');
    expect((root.querySelectorAll('section button')[1] as HTMLButtonElement).disabled).toBeTrue();
    expect(api.updateAiConfig).not.toHaveBeenCalled();
  });

  it('cancels pending configuration reads and writes on destruction', () => {
    const pendingRead = new Subject<PreferencesResponse>();
    api.preferences.and.returnValue(pendingRead.asObservable());
    const reading = TestBed.createComponent(SysPrefsView); reading.detectChanges();
    expect(pendingRead.observed).toBeTrue();
    reading.destroy();
    expect(pendingRead.observed).toBeFalse();

    api.preferences.and.returnValue(of(prefs));
    const pendingWrite = new Subject<void>();
    api.updateAiConfig.and.returnValue(pendingWrite.asObservable());
    const writing = TestBed.createComponent(SysPrefsView); writing.detectChanges();
    (writing.nativeElement.querySelectorAll('section button')[1] as HTMLButtonElement).click();
    expect(pendingWrite.observed).toBeTrue();
    writing.destroy();
    expect(pendingWrite.observed).toBeFalse();
  });
});