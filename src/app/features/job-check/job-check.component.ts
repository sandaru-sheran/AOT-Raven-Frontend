import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AotrApi } from '../../core/api/aotr-api';
import { JobCheckResponse, JobPostingRequest } from '../../shared/models/api.models';
import { failureMessage } from '../ui-state';

@Component({
  selector: 'app-job-check-view',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './job-check.component.html'
})
export class JobCheckView implements OnInit {
  private readonly api = inject(AotrApi);
  protected posting: JobPostingRequest = { title: '', company: null, sourceUrl: '', sourceDate: '', confidence: 1, currency: null, explicitSalary: null, salaryPeriod: null, requiredSkills: null };
  protected manualOverride = false;
  protected readonly result = signal<JobCheckResponse | null>(null);
  protected readonly busy = signal(false);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  ngOnInit(): void {
    this.api.latestJobCheck().subscribe({ next: value => this.result.set(value), error: error => { this.error.set(failureMessage(error)); this.loading.set(false); }, complete: () => this.loading.set(false) });
  }
  protected check(): void {
    this.busy.set(true); this.error.set(''); this.result.set(null);
    this.api.jobCheck({ manualOverride: this.manualOverride, postings: [this.posting] }).subscribe({ next: value => this.result.set(value), error: error => { this.error.set(failureMessage(error)); this.busy.set(false); }, complete: () => this.busy.set(false) });
  }
}
