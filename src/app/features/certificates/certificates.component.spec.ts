import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { CertificateResponse } from '../../shared/models/api.models';
import { CertificateView } from './certificates.component';

describe('Certificates audit', () => {
  let api: jasmine.SpyObj<AotrApi>;
  const certificate: CertificateResponse = {
    id: 'cert-1', issuer: 'Issuer', title: 'Credential', issuedOn: '2026-11-12',
    scope: 'Skills', evidenceUrl: 'https://example.org/evidence', state: 'PENDING',
  };

  beforeEach(() => {
    api = jasmine.createSpyObj<AotrApi>('AotrApi', ['certificateEvidence']);
    api.certificateEvidence.and.returnValue(of([certificate]));
    TestBed.configureTestingModule({ providers: [{ provide: AotrApi, useValue: api }] });
  });

  function create() {
    const fixture = TestBed.createComponent(CertificateView);
    fixture.detectChanges();
    return fixture;
  }

  it('shows server evidence with its actual verification state', () => {
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('PENDING');
    expect(page.textContent).toContain('Credential');
    expect(page.querySelector('a')?.getAttribute('href')).toBe('https://example.org/evidence');
    expect(api.certificateEvidence).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it('shows the empty state without inventing credentials', () => {
    api.certificateEvidence.and.returnValue(of([]));
    const fixture = create();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No certificate evidence recorded yet.');
    fixture.destroy();
  });

  it('does not link unsafe or malformed evidence URLs', () => {
    api.certificateEvidence.and.returnValue(of([
      { ...certificate, id: 'unsafe', evidenceUrl: 'javascript:alert(1)' },
      { ...certificate, id: 'relative', evidenceUrl: '/evidence' },
      { ...certificate, id: 'invalid', evidenceUrl: 'not a URL' },
      certificate,
    ]));
    const fixture = create();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('a').length).toBe(1);
    fixture.destroy();
  });

  it('reports failed and invalid reads instead of showing the empty state, then retries', () => {
    api.certificateEvidence.and.returnValue(throwError(() => new Error('offline')));
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('The request could not be completed.');
    expect(page.textContent).not.toContain('No certificate evidence recorded yet.');

    api.certificateEvidence.and.returnValue(of(null as unknown as CertificateResponse[]));
    (page.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Invalid certificate evidence response');

    api.certificateEvidence.and.returnValue(of([certificate]));
    (page.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')).toBeNull();
    expect(page.textContent).toContain('Credential');
    fixture.destroy();
  });

  it('cancels a pending read before retry and on destruction', () => {
    const first = new Subject<CertificateResponse[]>();
    api.certificateEvidence.and.returnValue(first);
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('[role="status"]')).not.toBeNull();
    expect(first.observed).toBeTrue();

    api.certificateEvidence.and.returnValue(of([certificate]));
    (fixture.componentInstance as unknown as { load: () => void }).load();
    fixture.detectChanges();
    expect(first.observed).toBeFalse();
    expect(page.textContent).toContain('Credential');

    const pending = new Subject<CertificateResponse[]>();
    api.certificateEvidence.and.returnValue(pending);
    (fixture.componentInstance as unknown as { load: () => void }).load();
    fixture.destroy();
    expect(pending.observed).toBeFalse();
  });
});