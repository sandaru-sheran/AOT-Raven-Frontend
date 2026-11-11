import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AotrApi } from '../../core/api/aotr-api';
import { CertificateResponse, CertificateSubmissionRequest } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-certificate-view',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './certificates.component.html'
})
export class CertificateView implements OnInit {
  private readonly api = inject(AotrApi);
  protected readonly certificates = signal<CertificateResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected draft: CertificateSubmissionRequest = { issuer: '', title: '', issuedOn: '', scope: '', evidenceUrl: '', costCents: 0, paywall: false };
  ngOnInit(): void { this.load(); }
  protected load(): void {
    this.loading.set(true); this.error.set(''); this.certificates.set([]);
    this.api.certificateEvidence().subscribe({ next: values => this.certificates.set(values), error: error => { this.error.set(failureMessage(error)); this.loading.set(false); }, complete: () => this.loading.set(false) });
  }
  protected submit(): void {
    if (this.busy()) return;
    this.busy.set(true); this.error.set('');
    this.api.submitCertificate(this.draft).subscribe({ next: value => { this.certificates.update(items => [...items, value]); this.draft = { issuer: '', title: '', issuedOn: '', scope: '', evidenceUrl: '', costCents: 0, paywall: false }; }, error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
  protected change(id: string, action: 'verify' | 'revoke'): void {
    if (this.busy()) return;
    this.busy.set(true); this.error.set('');
    const request = action === 'verify' ? this.api.verifyCertificate(id) : this.api.revokeCertificate(id);
    request.subscribe({ next: value => this.certificates.update(items => items.map(item => item.id === id ? value : item)), error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
}
