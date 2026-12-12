import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { CertificateResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-certificate-view',
  standalone: true,
  templateUrl: './certificates.component.html'
})
export class CertificateView implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  private loadRequest?: Subscription;
  protected readonly certificates = signal<CertificateResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  ngOnInit(): void { this.load(); }
  ngOnDestroy(): void { this.loadRequest?.unsubscribe(); }
  protected load(): void {
    this.loadRequest?.unsubscribe();
    this.loading.set(true); this.error.set(''); this.certificates.set([]);
    this.loadRequest = this.api.certificateEvidence().subscribe({
      next: values => {
        if (!Array.isArray(values)) {
          this.error.set('Invalid certificate evidence response. Please retry.');
          this.certificates.set([]);
        } else {
          this.certificates.set(values);
        }
        this.loading.set(false);
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
      complete: () => this.loading.set(false),
    });
  }
  protected evidenceUrl(value: string | null | undefined): string | null {
    if (typeof value !== 'string') return null;
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
    } catch {
      return null;
    }
  }
}
