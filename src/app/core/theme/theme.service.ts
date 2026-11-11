import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, signal } from '@angular/core';

export type LayoutMode = 'raven' | 'classic' | 'minimal' | 'landing';
export type TitleStyle = 'ascii' | 'logo' | 'text';
export type BackgroundEffect = 'both' | 'grid' | 'scanlines' | 'none';
export type ThemePreset = 'raven' | 'original' | 'phosphor' | 'ascendant' | 'matrix' | 'neon' |
  'crimson' | 'outrun' | 'ice' | 'custom';

export interface ThemeConfig {
  preset: ThemePreset;
  layout: LayoutMode;
  titleStyle: TitleStyle;
  backgroundEffect: BackgroundEffect;
  fontFamily: string;
  terminalFontFamily: string;
  colors: Record<string, string>;
}

const PRESETS: Record<Exclude<ThemePreset, 'custom'>, Record<string, string>> = {
  raven: { bg: '5,8,7', font: '224,239,227', cmd: '0,229,255', output: '155,231,176', prompt: '57,255,20', sys: '74,143,92', warn: '255,179,0', err: '255,85,85', border: '36,83,58', grid: '13,38,24', basic: '57,255,20', intermediate: '0,229,255', advanced: '255,179,0', architect: '255,85,85' },
  original: { bg: '5,8,7', font: '224,239,227', cmd: '0,229,255', output: '155,231,176', prompt: '0,255,102', sys: '74,143,92', warn: '255,179,0', err: '255,85,85', border: '36,83,58', grid: '13,38,24', basic: '0,255,102', intermediate: '0,229,255', advanced: '255,179,0', architect: '255,85,85' },
  phosphor: { bg: '3,10,5', font: '183,255,193', cmd: '115,255,135', output: '157,238,168', prompt: '0,255,65', sys: '74,158,87', warn: '232,255,94', err: '255,92,92', border: '26,91,39', grid: '9,47,18', basic: '0,255,65', intermediate: '115,255,135', advanced: '232,255,94', architect: '255,92,92' },
  ascendant: { bg: '7,6,16', font: '234,226,255', cmd: '178,132,255', output: '203,180,255', prompt: '122,255,219', sys: '119,104,161', warn: '255,196,110', err: '255,101,145', border: '70,48,110', grid: '30,22,55', basic: '122,255,219', intermediate: '178,132,255', advanced: '255,196,110', architect: '255,101,145' },
  matrix: { bg: '1,10,4', font: '167,255,178', cmd: '0,255,65', output: '131,214,143', prompt: '0,255,65', sys: '51,153,67', warn: '204,255,0', err: '255,51,51', border: '19,77,29', grid: '7,38,14', basic: '0,255,65', intermediate: '51,204,85', advanced: '204,255,0', architect: '255,51,51' },
  neon: { bg: '12,4,20', font: '255,226,255', cmd: '0,238,255', output: '255,173,255', prompt: '255,0,204', sys: '160,87,164', warn: '255,234,0', err: '255,48,96', border: '103,37,115', grid: '46,14,57', basic: '0,238,255', intermediate: '255,0,204', advanced: '255,234,0', architect: '255,48,96' },
  crimson: { bg: '15,5,7', font: '255,225,225', cmd: '255,126,126', output: '255,180,180', prompt: '255,53,53', sys: '166,75,75', warn: '255,191,71', err: '255,30,30', border: '115,35,42', grid: '54,13,18', basic: '255,126,126', intermediate: '255,191,71', advanced: '255,96,96', architect: '255,30,30' },
  outrun: { bg: '13,5,25', font: '238,220,255', cmd: '0,255,231', output: '255,143,222', prompt: '255,55,191', sys: '142,79,161', warn: '255,214,79', err: '255,61,111', border: '93,37,130', grid: '42,13,61', basic: '0,255,231', intermediate: '255,55,191', advanced: '255,214,79', architect: '255,61,111' },
  ice: { bg: '4,12,20', font: '220,244,255', cmd: '102,217,255', output: '171,231,255', prompt: '0,196,255', sys: '83,139,166', warn: '255,210,111', err: '255,106,106', border: '35,88,117', grid: '13,40,58', basic: '0,196,255', intermediate: '102,217,255', advanced: '255,210,111', architect: '255,106,106' },
};

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly state = signal<ThemeConfig>(this.readStored());
  readonly theme = this.state.asReadonly();
  readonly preset = computed(() => this.state().preset);
  readonly layout = computed(() => this.state().layout);
  readonly titleStyle = computed(() => this.state().titleStyle);

  constructor() {
    this.apply(this.state());
  }

  setPreset(preset: ThemePreset): void {
    const colors = preset === 'custom' ? this.state().colors : PRESETS[preset];
    this.update({ preset, colors: { ...colors } });
  }

  setLayout(layout: LayoutMode): void { this.update({ layout }); }
  setTitleStyle(titleStyle: TitleStyle): void { this.update({ titleStyle }); }
  setBackgroundEffect(backgroundEffect: BackgroundEffect): void { this.update({ backgroundEffect }); }

  update(partial: Partial<ThemeConfig>): void {
    const next = { ...this.state(), ...partial };
    this.state.set(next);
    this.apply(next);
    localStorage.setItem('aotr-theme', JSON.stringify(next));
  }

  exportJson(): string { return JSON.stringify(this.state(), null, 2); }

  importJson(json: string): void {
    const parsed = JSON.parse(json) as Partial<ThemeConfig>;
    if (!parsed.colors || typeof parsed.colors !== 'object') throw new Error('Theme JSON requires colors.');
    this.update({
      ...parsed,
      preset: 'custom',
      colors: { ...this.state().colors, ...parsed.colors },
    });
  }

  private apply(config: ThemeConfig): void {
    const root = this.document.documentElement;
    const c = config.colors;
    for (const [name, value] of Object.entries(c)) root.style.setProperty(`--${name}-rgb`, value);
    root.style.setProperty('--tier-basic-rgb', c['basic']);
    root.style.setProperty('--tier-intermediate-rgb', c['intermediate']);
    root.style.setProperty('--tier-advanced-rgb', c['advanced']);
    root.style.setProperty('--tier-architect-rgb', c['architect']);
    root.style.setProperty('--bg-color-rgb', c['bg']);
    root.style.setProperty('--font-color-rgb', c['font']);
    root.style.setProperty('--cmd-font-color-rgb', c['cmd']);
    root.style.setProperty('--output-font-color-rgb', c['output']);
    root.style.setProperty('--c-prompt-rgb', c['prompt']);
    root.style.setProperty('--c-sys-rgb', c['sys']);
    root.style.setProperty('--c-warn-rgb', c['warn']);
    root.style.setProperty('--c-err-rgb', c['err']);
    root.style.setProperty('--font-family', config.fontFamily);
    root.style.setProperty('--terminal-font-family', config.terminalFontFamily);
    root.dataset['layout'] = config.layout;
    root.dataset['titleStyle'] = config.titleStyle;
    root.dataset['backgroundEffect'] = config.backgroundEffect;
  }

  private readStored(): ThemeConfig {
    const fallback: ThemeConfig = {
      preset: 'original', layout: 'landing', titleStyle: 'ascii', backgroundEffect: 'both',
      fontFamily: "Consolas, 'Courier New', monospace",
      terminalFontFamily: "Consolas, 'Courier New', monospace",
      colors: { ...PRESETS.original },
    };
    try {
      const saved = JSON.parse(localStorage.getItem('aotr-theme') || 'null') as Partial<ThemeConfig> | null;
      return saved?.colors ? { ...fallback, ...saved, colors: { ...fallback.colors, ...saved.colors } } : fallback;
    } catch { return fallback; }
  }
}
