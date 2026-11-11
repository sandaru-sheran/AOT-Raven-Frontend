import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AotrApi } from '../../core/api/aotr-api';
import { LayoutMode, ThemePreset, ThemeService } from '../../core/theme/theme.service';

@Component({
  selector: 'app-sys-prefs',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './sys-prefs.component.html',
  styleUrl: './sys-prefs.component.css'
})
export class SysPrefsView implements OnInit {
  private readonly api = inject(AotrApi);
  readonly themes = inject(ThemeService);

  readonly layouts: { value: LayoutMode; label: string }[] = [
    { value: 'raven', label: '1. Ascendant (ASCII title)' },
    { value: 'classic', label: '2. Original (Box diagnostics)' },
    { value: 'minimal', label: '3. Terminal only (CLI)' },
    { value: 'landing', label: '4. Landing (Raven)' },
  ];

  readonly palettes: { value: ThemePreset; label: string }[] = [
    { value: 'raven', label: 'Raven Roles' },
    { value: 'original', label: 'Original Cyan' },
    { value: 'phosphor', label: 'Phosphor' },
    { value: 'matrix', label: 'Matrix Classic' },
    { value: 'crimson', label: 'Crimson Blood' },
    { value: 'ice', label: 'Ice Breaker' },
  ];

  ngOnInit(): void {
    this.api.preferences().subscribe({
      next: (prefs) => {
        // Fetches user preferences from backend for architectural readiness.
        // Currently only theme/layout are exposed in this UI.
        console.log('Preferences loaded:', prefs);
      },
      error: (err) => console.error('Failed to load preferences:', err)
    });
  }

  setLayout(layout: LayoutMode): void {
    this.themes.setLayout(layout);
  }

  applyPalette(palette: ThemePreset): void {
    this.themes.setPreset(palette);
  }

  close(): void {
    // Placeholder for closing behavior if needed
  }
}
