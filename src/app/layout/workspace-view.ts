import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-workspace-view',
  imports: [RouterLink],
  template: `
    <section class="workspace-card workspace-card--topic" aria-labelledby="view-title">
      <p class="workspace-eyebrow">WORKSPACE / {{ route.snapshot.url.join('/') || 'unknown' }}</p>
      <h1 id="view-title" class="workspace-title">{{ route.snapshot.data['title'] }}</h1>
      <p class="workspace-copy">{{ route.snapshot.data['description'] }}</p>
      <p class="workspace-copy workspace-copy--secondary">Check the address or use the navigation above to open a workspace page.</p>
      @if (route.snapshot.data['title'] === 'Command not found') {
        <a routerLink="/dashboard">Return to dashboard</a>
      }
    </section>
  `,
})
export class WorkspaceView {
  protected readonly route = inject(ActivatedRoute);
}