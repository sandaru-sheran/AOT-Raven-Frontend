import { Component, inject, OnInit, signal } from '@angular/core';
import { AotrApi } from '../../core/api/aotr-api';
import { CertificateResponse } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-certificate-view',
  standalone: true,
  templateUrl: './certificates.component.html'
})
export class CertificateView implements OnInit {
  private readonly api = inject(AotrApi);
  protected readonly certificates = signal<CertificateResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  ngOnInit(): void { this.load(); }
  protected load(): void {
    this.loading.set(true); this.error.set(''); this.certificates.set([]);
    this.api.certificateEvidence().subscribe({ next: values => this.certificates.set(values), error: error => { this.error.set(failureMessage(error)); this.loading.set(false); }, complete: () => this.loading.set(false) });
  }
}
