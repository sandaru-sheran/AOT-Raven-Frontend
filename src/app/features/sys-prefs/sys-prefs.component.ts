import { Component, DestroyRef, inject, OnInit, signal, viewChild, ElementRef, afterNextRender } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { AotrApi } from '../../core/api/aotr-api';
import { LayoutMode, ThemePreset, ThemeService } from '../../core/theme/theme.service';
import { AiProviderType, ExecutionMode, PreferencesResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-sys-prefs',
  standalone: true,
  templateUrl: './sys-prefs.component.html',
  styleUrl: './sys-prefs.component.css'
})
export class SysPrefsView implements OnInit {
  private readonly api = inject(AotrApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly themes = inject(ThemeService);

  protected readonly layouts: { value: LayoutMode; label: string }[] = [
    { value: 'raven', label: 'Ascendant (ASCII title)' },
    { value: 'classic', label: 'Original (Box diagnostics)' },
    { value: 'minimal', label: 'Terminal only (CLI)' },
    { value: 'landing', label: 'Landing (Raven)' },
  ];

  protected readonly palettes: { value: ThemePreset; label: string }[] = [
    { value: 'raven', label: 'Raven Roles' },
    { value: 'original', label: 'Original Cyan' },
    { value: 'phosphor', label: 'Phosphor' },
    { value: 'ascendant', label: 'Ascendant' },
    { value: 'matrix', label: 'Matrix Classic' },
    { value: 'neon', label: 'Neon' },
    { value: 'crimson', label: 'Crimson Blood' },
    { value: 'outrun', label: 'Outrun' },
    { value: 'ice', label: 'Ice Breaker' },
    { value: 'custom', label: 'Custom' },
  ];

  protected readonly providers: { value: AiProviderType; label: string }[] = [
    { value: 'AZURE_OPENAI', label: 'Azure OpenAI' },
    { value: 'OPENAI_COMPATIBLE', label: 'OpenAI compatible' },
    { value: 'ANTHROPIC', label: 'Anthropic' },
    { value: 'GEMINI', label: 'Gemini' },
    { value: 'LOCAL_LLM', label: 'Local LLM' },
  ];

  protected readonly provider = signal<AiProviderType>('OPENAI_COMPATIBLE');
  protected readonly baseUrl = signal('');
  protected readonly model = signal('');
  protected readonly apiKey = signal('');
  protected readonly keySaved = signal(false);
  protected readonly paused = signal(false);
  protected readonly busy = signal(false);
  protected readonly loading = signal(true);
  protected readonly loaded = signal(false);
  protected readonly status = signal('');
  protected readonly error = signal('');
  private readonly keyInput = viewChild<ElementRef<HTMLInputElement>>('keyInput');
  private readonly providerInput = viewChild<ElementRef<HTMLSelectElement>>('providerInput');

  constructor() {
    afterNextRender(() => {
      if (this.providerInput()) this.providerInput()!.nativeElement.value = this.provider();
    });
  }

  ngOnInit(): void {
    this.api.preferences().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: prefs => {
        if (!this.validPreferences(prefs)) {
          this.error.set('Preferences could not be loaded. Reload the page to try again.');
        } else {
          this.loaded.set(true);
          this.paused.set(prefs.executionMode !== 'DIRECT_API');
          this.keySaved.set(prefs.aiKeyConfigured ?? false);
          if (prefs.aiProviderType) {
            this.provider.set(prefs.aiProviderType);
            if (this.providerInput()) this.providerInput()!.nativeElement.value = prefs.aiProviderType;
          }
          this.baseUrl.set(prefs.aiBaseUrl ?? '');
        }
        this.loading.set(false);
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
    });
  }

  private validPreferences(prefs: PreferencesResponse | null): prefs is PreferencesResponse {
    return !!prefs && (prefs.executionMode === 'DIRECT_API' || prefs.executionMode === 'EXTERNAL_CHATBOT_FREE') &&
      typeof prefs.aiKeyConfigured === 'boolean' &&
      (prefs.aiProviderType == null || this.providers.some(option => option.value === prefs.aiProviderType)) &&
      (prefs.aiBaseUrl == null || typeof prefs.aiBaseUrl === 'string');
  }

  protected setLayout(event: Event): void {
    this.themes.setLayout((event.target as HTMLSelectElement).value as LayoutMode);
  }

  protected setPalette(event: Event): void {
    this.themes.setPreset((event.target as HTMLSelectElement).value as ThemePreset);
  }

  protected applyAndClose(): void {
    void this.router.navigateByUrl('/dashboard');
  }

  protected save(): void {
    if (this.busy() || this.loading() || !this.loaded()) return;
    const key = this.apiKey();
    const url = this.baseUrl().trim();
    if (!key.trim() && !this.keySaved()) {
      this.error.set('Enter an API key before saving. Existing keys are never displayed.');
      return;
    }
    if (!this.validBaseUrl(url)) {
      this.error.set('Enter a valid HTTP(S) base URL before saving.');
      return;
    }
    if (!this.providers.some(option => option.value === this.provider())) {
      this.error.set('Select a valid AI provider before saving.');
      return;
    }
    this.updateConfig(key.trim() ? key : undefined, url, this.paused() ? 'EXTERNAL_CHATBOT_FREE' : 'DIRECT_API', 'AI configuration saved. Connection has not been tested.', true);
  }

  private validBaseUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return (url.protocol === 'https:' || url.protocol === 'http:') && !!url.hostname && !url.username && !url.password;
    } catch { return false; }
  }

  protected togglePaused(): void {
    if (this.busy() || this.loading() || !this.loaded() || !this.keySaved()) return;
    const next = !this.paused();
    this.busy.set(true);
    this.error.set('');
    this.status.set('');
    this.api.updatePreferences({ executionMode: next ? 'EXTERNAL_CHATBOT_FREE' : 'DIRECT_API' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.paused.set(next);
        this.busy.set(false);
        this.status.set(next ? 'AI requests paused. The saved key is retained.' : 'AI requests enabled.');
      },
      error: error => { this.error.set(failureMessage(error)); this.busy.set(false); },
    });
  }

  protected deleteKey(): void {
    if (this.busy() || this.loading() || !this.loaded() || !this.keySaved() || !window.confirm('Permanently delete your saved API key?')) return;
    this.updateConfig(null, this.baseUrl().trim() || null, 'EXTERNAL_CHATBOT_FREE', 'API key deleted. AI requests are paused.', false);
  }

  private updateConfig(key: string | null | undefined, url: string | null, mode: ExecutionMode, message: string, keyConfigured: boolean): void {
    this.busy.set(true);
    this.error.set('');
    this.status.set('');
    this.api.updateAiConfig({ ...(key !== undefined ? { apiKey: key } : {}), baseUrl: url, providerType: this.provider(), executionMode: mode }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.apiKey.set('');
        if (this.keyInput()) this.keyInput()!.nativeElement.value = '';
        this.keySaved.set(keyConfigured);
        this.paused.set(mode !== 'DIRECT_API');
        this.status.set(message);
        this.busy.set(false);
      },
      error: error => { this.error.set(failureMessage(error)); this.busy.set(false); },
    });
  }
}
