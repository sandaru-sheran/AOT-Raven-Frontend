import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { JobCheckResponse, JobPostingRequest } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-job-check-view',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './job-check.component.html'
})
export class JobCheckView implements OnInit, OnDestroy {
  private readonly api = inject(AotrApi);
  private latestRequest?: Subscription;
  private checkRequest?: Subscription;
  protected posting: JobPostingRequest = { title: '', company: null, sourceUrl: '', sourceDate: '', confidence: 1, currency: null, explicitSalary: null, salaryPeriod: null, requiredSkills: null };
  protected manualOverride = false;
  protected readonly result = signal<JobCheckResponse | null>(null);
  protected readonly busy = signal(false);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  ngOnInit(): void {
    this.latestRequest = this.api.latestJobCheck().subscribe({
      next: value => {
        if (value !== null && !this.validResult(value)) {
          this.error.set('Invalid latest Job Check response.');
          return;
        }
        this.result.set(value);
      },
      error: error => { this.error.set(failureMessage(error)); this.loading.set(false); },
      complete: () => this.loading.set(false),
    });
  }
  protected check(): void {
    if (this.busy()) return;
    const title = this.posting.title.trim();
    const sourceUrl = this.posting.sourceUrl.trim();
    const sourceDate = this.posting.sourceDate;
    const confidence = Number(this.posting.confidence);
    const salary = this.posting.explicitSalary;
    const currency = this.posting.currency?.trim().toUpperCase() || null;
    let url: URL;
    try { url = new URL(sourceUrl); } catch { this.error.set('Enter a valid public HTTP(S) source URL.'); return; }
    if (!title || title.length > 200 || !/^https?:$/.test(url.protocol) || !url.hostname || sourceUrl.length > 2048 ||
        url.username || url.password) {
      this.error.set('Enter a job title and a valid public HTTP(S) source URL.'); return;
    }
    const parsedDate = new Date(`${sourceDate}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sourceDate) ||
        !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== sourceDate ||
        parsedDate.getTime() > Date.now()) {
      this.error.set('Enter a valid source date that is not in the future.'); return;
    }
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1 ||
        this.posting.confidence === null || this.posting.confidence === undefined ||
        String(this.posting.confidence).trim() === '') {
      this.error.set('Confidence must be between 0 and 1.'); return;
    }
    if (salary !== null && salary !== undefined &&
        (String(salary).trim() === '' || !Number.isFinite(Number(salary)) || Number(salary) < 0)) {
      this.error.set('Explicit salary must be a nonnegative number.'); return;
    }
    if (salary !== null && salary !== undefined && (!currency || !/^[A-Z]{3}$/.test(currency) || !this.posting.salaryPeriod)) {
      this.error.set('A salary requires a three-letter currency and salary period.'); return;
    }
    if ((this.posting.company?.trim().length ?? 0) > 200 ||
        (this.posting.requiredSkills?.trim().length ?? 0) > 2000) {
      this.error.set('Company or required skills exceed the permitted length.'); return;
    }
    if (salary === null || salary === undefined) {
      if (currency || this.posting.salaryPeriod) {
        this.error.set('Enter an explicit salary or clear its currency and period.'); return;
      }
    }
    const posting: JobPostingRequest = {
      title, company: this.posting.company?.trim() || null, sourceUrl, sourceDate,
      confidence, explicitSalary: salary === null || salary === undefined ? null : Number(salary),
      currency, salaryPeriod: this.posting.salaryPeriod, requiredSkills: this.posting.requiredSkills?.trim() || null,
    };
    this.latestRequest?.unsubscribe();
    this.loading.set(false);
    this.busy.set(true);
    this.error.set('');
    let confirmed = false;
    this.checkRequest = this.api.jobCheck({ manualOverride: this.manualOverride, postings: [posting] }).subscribe({
      next: value => {
        if (!this.validResult(value)) { this.error.set('Invalid Job Check response.'); return; }
        confirmed = true;
        this.result.set(value);
      },
      error: error => { this.error.set(failureMessage(error)); this.busy.set(false); },
      complete: () => {
        if (!confirmed && !this.error()) this.error.set('Job Check was not confirmed by the server.');
        this.busy.set(false);
      },
    });
  }

  private validResult(value: JobCheckResponse): boolean {
    return !!value && typeof value.status === 'string' && !!value.status.trim() &&
      typeof value.checkedAt === 'string' && !!value.checkedAt &&
      typeof value.manualOverride === 'boolean' &&
      Number.isInteger(value.postingCount) && value.postingCount >= 0 &&
      (value.sourceDate == null || typeof value.sourceDate === 'string') &&
      (value.confidence == null || (typeof value.confidence === 'number' && Number.isFinite(value.confidence) && value.confidence >= 0 && value.confidence <= 1)) &&
      (value.lowestSalary == null || typeof value.lowestSalary === 'string');
  }

  ngOnDestroy(): void {
    this.latestRequest?.unsubscribe();
    this.checkRequest?.unsubscribe();
  }
}
