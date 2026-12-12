import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { ApiFailure } from '../../core/api/api-error';
import { OperationPhase, RavenCoreResponse } from '../../shared/models/api.models';
import { RavenCoreView } from './raven-core.component';

describe('Raven Core audit', () => {
  let api: jasmine.SpyObj<AotrApi>;
  const phases: OperationPhase[] = ['DESIGN', 'BUILD', 'BREAK', 'HARDEN', 'REPORT', 'DEFEND'];
  const operation = (evidence: RavenCoreResponse['evidence'] = [], status = 'ACTIVE'): RavenCoreResponse => ({
    id: 'operation-1', status, score: null, resultLine: null, remediationPhase: null,
    remediation: null, finalToken: null, evidence, packs: [],
    createdAt: '2026-11-13T00:00:00Z', evaluatedAt: null,
  });
  type View = {
    load: () => void; start: () => void; savePhase: (phase: OperationPhase) => void; evaluate: () => void;
    operation: () => RavenCoreResponse | null; loading: () => boolean; busy: () => boolean;
    error: () => string; canStart: () => boolean; drafts: Partial<Record<OperationPhase, string>>;
  };

  beforeEach(() => {
    api = jasmine.createSpyObj<AotrApi>('AotrApi', [
      'ravenCore', 'startRavenCore', 'ravenCorePhase', 'evaluateRavenCore',
    ]);
    api.ravenCore.and.returnValue(of(operation()));
    api.startRavenCore.and.returnValue(of(operation()));
    api.ravenCorePhase.and.returnValue(of(operation([{ phase: 'DESIGN', evidence: 'Saved' }])));
    api.evaluateRavenCore.and.returnValue(of(operation()));
    TestBed.configureTestingModule({ providers: [{ provide: AotrApi, useValue: api }] });
  });

  function create() {
    const fixture = TestBed.createComponent(RavenCoreView);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const view = fixture.debugElement.children[0].componentInstance as View;
    return { fixture, page, view };
  }

  it('loads server-owned packs and evidence, and does not offer start on read failure', async () => {
    api.ravenCore.and.returnValue(of({ ...operation([{ phase: 'DESIGN', evidence: 'Saved' }]),
      packs: [{ packId: 'pack', sectionId: 'section', subjectId: 'subject', path: 'AI', revision: 1, sourceIds: 'source' }] }));
    const first = create();
    await first.fixture.whenStable();
    first.fixture.detectChanges();
    expect(first.page.textContent).toContain('Captured Source Packs: 1');
    expect((first.page.querySelector('textarea') as HTMLTextAreaElement).value).toBe('Saved');
    expect(first.page.querySelectorAll('button')).toHaveSize(7);
    first.fixture.destroy();

    api.ravenCore.and.returnValue(throwError(() => new Error('offline')));
    const second = create();
    expect(second.view.error()).toContain('could not be completed');
    expect((second.page.querySelector('button') as HTMLButtonElement).disabled).toBeTrue();
    second.view.start();
    expect(api.startRavenCore).not.toHaveBeenCalled();
    second.fixture.destroy();
  });

  it('starts only after a missing read and requires a confirmed response', () => {
    api.ravenCore.and.returnValue(throwError(() => new ApiFailure('missing', 'Not found', 404, null, null)));
    api.startRavenCore.and.returnValue(of(null as unknown as RavenCoreResponse));
    const { fixture, page, view } = create();
    expect((page.querySelector('button') as HTMLButtonElement).disabled).toBeFalse();
    view.start();
    expect(view.operation()).toBeNull();
    expect(view.error()).toContain('Invalid operation response');
    api.startRavenCore.and.returnValue(of(operation()));
    view.start();
    expect(api.startRavenCore).toHaveBeenCalledTimes(2);
    expect(view.operation()?.id).toBe('operation-1');
    expect(view.canStart()).toBeFalse();
    fixture.destroy();
  });

  it('rejects malformed and empty reads rather than mistaking them for an unstarted operation', () => {
    api.ravenCore.and.returnValue(of({ ...operation(), evidence: null } as unknown as RavenCoreResponse));
    const first = create();
    expect(first.view.error()).toContain('Invalid operation response');
    expect(first.view.canStart()).toBeFalse();
    first.fixture.destroy();

    api.ravenCore.and.returnValue(of() as ReturnType<AotrApi['ravenCore']>);
    const second = create();
    expect(second.view.error()).toContain('not received');
    expect(second.view.loading()).toBeFalse();
    expect((second.page.querySelector('button') as HTMLButtonElement).disabled).toBeTrue();
    second.fixture.destroy();
  });

  it('preserves other unsaved drafts and does not accept unconfirmed saves', async () => {
    const pending = new Subject<RavenCoreResponse>();
    api.ravenCorePhase.and.returnValue(pending);
    const { fixture, page, view } = create();
    view.drafts.DESIGN = '  Saved  ';
    view.drafts.BUILD = 'Still typing';
    view.savePhase('DESIGN');
    expect(api.ravenCorePhase).toHaveBeenCalledWith('DESIGN', 'Saved');
    expect(view.busy()).toBeTrue();
    view.savePhase('BUILD');
    expect(api.ravenCorePhase).toHaveBeenCalledTimes(1);
    pending.next(operation([{ phase: 'DESIGN', evidence: 'Saved' }]));
    pending.complete();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(view.drafts.BUILD).toBe('Still typing');
    expect((page.querySelectorAll('textarea')[1] as HTMLTextAreaElement).value).toBe('Still typing');
    api.ravenCorePhase.and.returnValue(of({ ...operation([{ phase: 'DESIGN', evidence: 'Changed' }]), id: 'other' }));
    view.drafts.DESIGN = 'New text';
    view.savePhase('DESIGN');
    expect(view.error()).toContain('not confirmed');
    expect(view.operation()?.evidence[0].evidence).toBe('Saved');
    expect(view.drafts.DESIGN).toBe('New text');
    fixture.destroy();
  });

  it('only evaluates six distinct nonempty saved phases and respects a cleared operation', () => {
    api.ravenCore.and.returnValue(of(operation(phases.map(phase => ({ phase: 'DESIGN', evidence: phase })))));
    const { fixture, page, view } = create();
    expect((page.querySelectorAll('button')[6] as HTMLButtonElement).disabled).toBeTrue();
    view.evaluate();
    expect(api.evaluateRavenCore).not.toHaveBeenCalled();
    api.ravenCore.and.returnValue(of(operation(phases.map(phase => ({ phase, evidence: phase })))));
    view.load();
    fixture.detectChanges();
    expect((page.querySelectorAll('button')[6] as HTMLButtonElement).disabled).toBeFalse();
    api.evaluateRavenCore.and.returnValue(of({ ...operation(phases.map(phase => ({ phase, evidence: phase })), 'CLEARED'), finalToken: 'server-token' }));
    view.evaluate();
    fixture.detectChanges();
    expect(page.textContent).toContain('server-token');
    view.evaluate();
    view.drafts.DESIGN = 'Cannot edit';
    view.savePhase('DESIGN');
    expect(api.evaluateRavenCore).toHaveBeenCalledTimes(1);
    expect(api.ravenCorePhase).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('keeps previous authoritative state on failed or empty evaluation', () => {
    api.ravenCore.and.returnValue(of(operation(phases.map(phase => ({ phase, evidence: phase })))));
    const { fixture, view } = create();
    api.evaluateRavenCore.and.returnValue(of() as ReturnType<AotrApi['evaluateRavenCore']>);
    view.evaluate();
    expect(view.error()).toContain('not confirmed');
    expect(view.operation()?.status).toBe('ACTIVE');
    api.evaluateRavenCore.and.returnValue(throwError(() => new Error('offline')));
    view.evaluate();
    expect(view.error()).toContain('could not be completed');
    expect(view.busy()).toBeFalse();
    fixture.destroy();
  });

  it('cancels pending reads on retry and all pending operations on destruction', () => {
    const first = new Subject<RavenCoreResponse>();
    const second = new Subject<RavenCoreResponse>();
    api.ravenCore.and.returnValues(first, second);
    const { fixture, view } = create();
    expect(view.loading()).toBeTrue();
    view.load();
    expect(first.observed).toBeFalse();
    second.next(operation());
    second.complete();
    const pending = new Subject<RavenCoreResponse>();
    api.ravenCorePhase.and.returnValue(pending);
    view.drafts.DESIGN = 'Evidence';
    view.savePhase('DESIGN');
    fixture.destroy();
    expect(pending.observed).toBeFalse();
  });
});