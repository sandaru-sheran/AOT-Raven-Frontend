import { Component, inject, OnInit, signal, viewChild, ElementRef, afterNextRender } from '@angular/core';
import { Router } from '@angular/router';
import { AotrApi } from '../../core/api/aotr-api';
import { LayoutMode, ThemePreset, ThemeService } from '../../core/theme/theme.service';
import { AiProviderType, ExecutionMode } from '../../shared/models/api.models';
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
    this.api.preferences().subscribe({
      next: prefs => {
        this.paused.set(prefs.executionMode !== 'DIRECT_API');
        this.keySaved.set(prefs.aiKeyConfigured ?? false);
        if (prefs.aiProviderType) {
          this.provider.set(prefs.aiProviderType);
          if (this.providerInput()) this.providerInput()!.nativeElement.value = prefs.aiProviderType;
        }
        this.baseUrl.set(prefs.aiBaseUrl ?? '');
      },
      error: error => this.error.set(failureMessage(error)),
    });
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
    const key = this.apiKey().trim();
    const url = this.baseUrl().trim();
    if (!key) {
      this.error.set('Enter an API key before saving. Existing keys are never displayed.');
      return;
    }
    if (!url) {
      this.error.set('Enter a base URL before saving.');
      return;
    }
    this.updateConfig(key, url, this.paused() ? 'EXTERNAL_CHATBOT_FREE' : 'DIRECT_API', 'AI configuration saved. Connection has not been tested.');
  }

  protected togglePaused(): void {
    if (!this.keySaved()) return;
    const next = !this.paused();
    this.busy.set(true);
    this.error.set('');
    this.status.set('');
    this.api.updatePreferences({ executionMode: next ? 'EXTERNAL_CHATBOT_FREE' : 'DIRECT_API' }).subscribe({
      next: () => {
        this.paused.set(next);
        this.busy.set(false);
        this.status.set(next ? 'AI requests paused. The saved key is retained.' : 'AI requests enabled.');
      },
      error: error => { this.error.set(failureMessage(error)); this.busy.set(false); },
    });
  }

  protected deleteKey(): void {
    if (!this.keySaved() || !window.confirm('Permanently delete your saved API key?')) return;
    this.updateConfig(null, this.baseUrl().trim() || null, 'EXTERNAL_CHATBOT_FREE', 'API key deleted. AI requests are paused.');
  }

  private updateConfig(key: string | null, url: string | null, mode: ExecutionMode, message: string): void {
    this.busy.set(true);
    this.error.set('');
    this.status.set('');
    this.api.updateAiConfig({ apiKey: key, baseUrl: url, providerType: this.provider(), executionMode: mode }).subscribe({
      next: () => {
        this.apiKey.set('');
        if (this.keyInput()) this.keyInput()!.nativeElement.value = '';
        this.keySaved.set(key !== null);
        this.paused.set(mode !== 'DIRECT_API');
        this.status.set(message);
        this.busy.set(false);
      },
      error: error => { this.error.set(failureMessage(error)); this.busy.set(false); },
    });
  }
}
