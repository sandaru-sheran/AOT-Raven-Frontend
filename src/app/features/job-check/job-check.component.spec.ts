import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { JobCheckRequest, JobCheckResponse } from '../../shared/models/api.models';
import { JobCheckView } from './job-check.component';

describe('Job Check audit', () => {
  let api: jasmine.SpyObj<AotrApi>;
  const result: JobCheckResponse = {
    id: 'check-1', status: 'FRESH', checkedAt: '2026-11-10T05:00:00Z', manualOverride: false,
    sourceUrl: 'https://example.org/jobs/1', sourceDate: '2026-11-10', confidence: 1,
    lowestSalary: 'USD 120000 / year', postingCount: 1,
  };
  type View = {
    posting: JobCheckRequest['postings'][number]; manualOverride: boolean;
    check: () => void; result: () => JobCheckResponse | null; busy: () => boolean;
    loading: () => boolean; error: () => string;
  };

  beforeEach(() => {
    api = jasmine.createSpyObj<AotrApi>('AotrApi', ['latestJobCheck', 'jobCheck']);
    api.latestJobCheck.and.returnValue(of(null));
    api.jobCheck.and.returnValue(of(result));
    TestBed.configureTestingModule({ imports: [FormsModule], providers: [{ provide: AotrApi, useValue: api }] });
  });

  function create() {
    const fixture = TestBed.createComponent(JobCheckView);
    fixture.detectChanges();
    return { fixture, view: fixture.componentInstance as unknown as View };
  }

  function valid(view: View) {
    Object.assign(view.posting, {
      title: ' Platform Engineer ', sourceUrl: ' https://example.org/jobs/1 ', sourceDate: '2026-11-10',
      confidence: 0.8, explicitSalary: 120000, currency: 'usd', salaryPeriod: 'YEAR',
    });
  }

  it('loads an authoritative latest result and submits a normalized posting', () => {
    api.latestJobCheck.and.returnValue(of(result));
    const { fixture, view } = create();
    expect(view.result()).toEqual(result);
    expect(view.loading()).toBeFalse();
    valid(view);
    view.manualOverride = true;
    view.check();
    expect(api.jobCheck).toHaveBeenCalledWith({ manualOverride: true, postings: [jasmine.objectContaining({
      title: 'Platform Engineer', sourceUrl: 'https://example.org/jobs/1', confidence: 0.8,
      explicitSalary: 120000, currency: 'USD', salaryPeriod: 'YEAR',
    })] });
    expect(view.result()).toEqual(result);
    fixture.destroy();
  });

  it('rejects unsafe URLs, invalid dates, confidence and incomplete salary without calling the API', () => {
    const { fixture, view } = create();
    valid(view);
    const cases: Array<[Partial<View['posting']>, string]> = [
      [{ sourceUrl: 'javascript:alert(1)' }, 'HTTP(S)'],
      [{ sourceDate: '2026-02-30' }, 'source date'],
      [{ sourceDate: '2099-01-01' }, 'source date'],
      [{ confidence: 2 }, 'Confidence'],
      [{ confidence: Number.NaN }, 'Confidence'],
      [{ explicitSalary: -1 }, 'salary'],
      [{ currency: null }, 'currency'],
      [{ explicitSalary: null, currency: 'USD' }, 'clear'],
    ];
    for (const [change, message] of cases) {
      valid(view);
      Object.assign(view.posting, change);
      view.check();
      expect(view.error()).withContext(JSON.stringify(change)).toContain(message);
    }
    expect(api.jobCheck).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('allows postings without salary and does not invent a salary', () => {
    const { fixture, view } = create();
    valid(view);
    Object.assign(view.posting, { explicitSalary: null, currency: null, salaryPeriod: null });
    view.check();
    expect(api.jobCheck).toHaveBeenCalledWith(jasmine.objectContaining({
      postings: [jasmine.objectContaining({ explicitSalary: null, currency: null, salaryPeriod: null })],
    }));
    fixture.destroy();
  });

  it('cancels the latest read when submitting and prevents duplicate submissions', () => {
    const latest = new Subject<JobCheckResponse | null>();
    const pending = new Subject<JobCheckResponse>();
    api.latestJobCheck.and.returnValue(latest);
    api.jobCheck.and.returnValue(pending);
    const { fixture, view } = create();
    valid(view);
    view.check();
    expect(latest.observed).toBeFalse();
    expect(view.loading()).toBeFalse();
    expect(view.busy()).toBeTrue();
    view.check();
    expect(api.jobCheck).toHaveBeenCalledTimes(1);
    fixture.destroy();
    expect(pending.observed).toBeFalse();
  });

  it('keeps the last confirmed result on failed, empty, or malformed submissions', () => {
    api.latestJobCheck.and.returnValue(of(result));
    const { fixture, view } = create();
    valid(view);
    api.jobCheck.and.returnValue(throwError(() => new Error('offline')));
    view.check();
    expect(view.error()).toContain('could not be completed');
    expect(view.result()).toEqual(result);
    api.jobCheck.and.returnValue(of() as ReturnType<AotrApi['jobCheck']>);
    view.check();
    expect(view.error()).toContain('not confirmed');
    api.jobCheck.and.returnValue(of(null as unknown as JobCheckResponse));
    view.check();
    expect(view.error()).toContain('Invalid Job Check response');
    expect(view.result()).toEqual(result);
    expect(view.busy()).toBeFalse();
    fixture.destroy();
  });

  it('reports an invalid latest response and cancels pending reads on destruction', () => {
    api.latestJobCheck.and.returnValue(of({} as JobCheckResponse));
    const first = create();
    expect(first.view.error()).toContain('Invalid latest Job Check response');
    expect(first.view.result()).toBeNull();
    first.fixture.destroy();

    const pending = new Subject<JobCheckResponse | null>();
    api.latestJobCheck.and.returnValue(pending);
    const second = create();
    expect(pending.observed).toBeTrue();
    second.fixture.destroy();
    expect(pending.observed).toBeFalse();
  });
});