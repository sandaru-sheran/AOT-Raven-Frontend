import { fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../../core/api/aotr-api';
import { CareerSkillResponse, JobCheckResponse, PathResponse, SubjectResponse } from '../../shared/models/api.models';
import { CareerView } from './career.component';

describe('Career sheet audit', () => {
  let api: jasmine.SpyObj<AotrApi>;
  const verified: CareerSkillResponse = {
    id: 'verified', sectionId: 'section', skillName: 'Checked', path: 'AI',
    verified: true, lockedBaseline: false, verifiedAt: null, grade: 'ADVANCED',
  };
  const path: PathResponse = { id: 'p1', code: 'AI', displayName: 'AI' };
  const subject: SubjectResponse = {
    id: 'subject', pathId: 'p1', name: 'Subject', fusion: null, difficulty: null,
    studyHours: null, pathPlacement: 'INSIDE',
    skills: [{ name: 'Checked', tier: 'ADVANCED', description: 'Server description.' }],
  };
  const jobCheck: JobCheckResponse = {
    id: 'check', status: 'CHECKED', checkedAt: '2026-11-12T00:00:00Z',
    manualOverride: false, sourceUrl: 'https://example.com/job', sourceDate: '2026-11-12',
    confidence: 1, lowestSalary: 'USD 42000', postingCount: 1,
  };

  beforeEach(() => {
    api = jasmine.createSpyObj<AotrApi>('AotrApi', ['verifiedSkills', 'paths', 'subjects', 'latestJobCheck', 'generateCareerRoles', 'calculateSalary']);
    api.verifiedSkills.and.returnValue(of([verified]));
    api.paths.and.returnValue(of([path]));
    api.subjects.and.returnValue(of([subject]));
    api.latestJobCheck.and.returnValue(of(jobCheck));
    TestBed.configureTestingModule({ providers: [{ provide: AotrApi, useValue: api }] });
  });

  function create() {
    const fixture = TestBed.createComponent(CareerView);
    fixture.detectChanges();
    return fixture;
  }

  function action(card: HTMLElement, label: string): HTMLButtonElement {
    const button = Array.from(card.querySelectorAll('button')).find(item => item.textContent?.includes(label));
    if (!button) throw new Error(`Missing ${label} button`);
    return button;
  }

  it('uses outlined submit buttons and a styled currency dropdown', () => {
    const fixture = create();
    for (const label of ['Eligible career roles', 'Minimum possible salary']) {
      const card = (fixture.nativeElement as HTMLElement).querySelector(`[aria-label="${label}"]`) as HTMLElement;
      const buttons = card.querySelectorAll('.actions button');
      expect(buttons.length).toBe(3);
      expect(buttons[0].classList.contains('text-cyber-green')).toBeTrue();
      expect(buttons[1].classList.contains('text-cyber-green')).toBeTrue();
      expect(buttons[2].classList.contains('rv-btn')).toBeTrue();
      expect(buttons[2].textContent).toContain('Submit →');
      expect((buttons[2] as HTMLButtonElement).disabled).toBeTrue();
    }
    const salary = (fixture.nativeElement as HTMLElement).querySelector('[aria-label="Minimum possible salary"]') as HTMLElement;
    const select = salary.querySelector('#loadout-currency') as HTMLSelectElement;
    expect(select.options.length).toBe(5);
    expect(getComputedStyle(select).backgroundColor).toBe('rgb(2, 8, 5)');
    expect(getComputedStyle(select).borderTopStyle).toBe('solid');
    fixture.destroy();
  });

  it('generates roles with the website API and keeps the manual workflow available', () => {
    api.generateCareerRoles.and.returnValue(of('Security Analyst'));
    const fixture = create();
    const roles = (fixture.nativeElement as HTMLElement).querySelector('[aria-label="Eligible career roles"]') as HTMLElement;
    action(roles, 'Generate Roles').click(); fixture.detectChanges();
    expect(api.generateCareerRoles).toHaveBeenCalledTimes(1);
    expect(roles.textContent).toContain('Security Analyst');
    expect(action(roles, 'Copy Prompt')).toBeTruthy();
    expect(roles.querySelector('input')).not.toBeNull();
    fixture.destroy();
  });

  it('generates a salary in the selected currency without replacing the source-backed check', () => {
    api.calculateSalary.and.returnValue(of(42000));
    const fixture = create();
    const salary = (fixture.nativeElement as HTMLElement).querySelector('[aria-label="Minimum possible salary"]') as HTMLElement;
    const select = salary.querySelector('select') as HTMLSelectElement;
    select.value = 'EUR'; select.dispatchEvent(new Event('change')); fixture.detectChanges();
    action(salary, 'Generate Salary').click(); fixture.detectChanges();
    expect(api.calculateSalary).toHaveBeenCalledOnceWith('EUR');
    expect(salary.textContent).toContain('EUR 42000 (AI estimate)');
    expect(salary.textContent).toContain('USD 42000');
    select.value = 'GBP'; select.dispatchEvent(new Event('change')); fixture.detectChanges();
    expect(salary.textContent).not.toContain('EUR 42000');
    expect(salary.textContent).toContain('USD 42000');
    fixture.destroy();
  });

  it('disables duplicate generation, reports failures, and retains previous results', () => {
    api.generateCareerRoles.and.returnValue(of('Security Analyst'));
    api.calculateSalary.and.returnValue(of(42000));
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    const roles = page.querySelector('[aria-label="Eligible career roles"]') as HTMLElement;
    const salary = page.querySelector('[aria-label="Minimum possible salary"]') as HTMLElement;
    action(roles, 'Generate Roles').click();
    action(salary, 'Generate Salary').click(); fixture.detectChanges();

    const pending = new Subject<string>();
    api.generateCareerRoles.and.returnValue(pending);
    action(roles, 'Generate Roles').click(); fixture.detectChanges();
    expect(pending.observed).toBeTrue();
    expect(action(roles, 'Generating Roles').disabled).toBeTrue();
    action(roles, 'Generating Roles').click();
    expect(api.generateCareerRoles).toHaveBeenCalledTimes(2);
    pending.error(new Error('offline')); fixture.detectChanges();
    expect(roles.textContent).toContain('Security Analyst');
    expect(roles.querySelector('[role="alert"]')?.textContent).toContain('The request could not be completed.');

    api.calculateSalary.and.returnValue(of(-1));
    action(salary, 'Generate Salary').click(); fixture.detectChanges();
    expect(salary.textContent).toContain('USD 42000 (AI estimate)');
    expect(salary.querySelector('[role="alert"]')?.textContent).toContain('invalid');
    fixture.destroy();
  });

  it('cancels pending salary requests on currency change and pending generation on destroy', () => {
    const pendingSalary = new Subject<number>();
    const pendingRoles = new Subject<string>();
    api.calculateSalary.and.returnValue(pendingSalary);
    api.generateCareerRoles.and.returnValue(pendingRoles);
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    const salary = page.querySelector('[aria-label="Minimum possible salary"]') as HTMLElement;
    action(salary, 'Generate Salary').click();
    action(page.querySelector('[aria-label="Eligible career roles"]') as HTMLElement, 'Generate Roles').click();
    expect(pendingSalary.observed).toBeTrue();
    expect(pendingRoles.observed).toBeTrue();
    const select = salary.querySelector('select') as HTMLSelectElement;
    select.value = 'CAD'; select.dispatchEvent(new Event('change'));
    expect(pendingSalary.observed).toBeFalse();
    fixture.destroy();
    expect(pendingRoles.observed).toBeFalse();
  });

  it('keeps roles and salary paste inputs independent and clears each on placeholder submission', fakeAsync(() => {
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    const roles = page.querySelector('[aria-label="Eligible career roles"]') as HTMLElement;
    const salary = page.querySelector('[aria-label="Minimum possible salary"]') as HTMLElement;
    const rolesInput = roles.querySelector('input') as HTMLInputElement;
    const salaryInput = salary.querySelector('input') as HTMLInputElement;
    expect(rolesInput.placeholder).toContain('Paste AI response here');
    expect(rolesInput.classList.contains('bg-transparent')).toBeTrue();
    expect(rolesInput.classList.contains('border-b')).toBeTrue();
    const rolesSubmit = action(roles, 'Submit');
    const salarySubmit = action(salary, 'Submit');
    expect(rolesSubmit.disabled).toBeTrue();
    rolesInput.value = 'Analyst'; rolesInput.dispatchEvent(new Event('input'));
    salaryInput.value = 'USD 42000'; salaryInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    rolesSubmit.click(); fixture.detectChanges();
    expect(rolesInput.value).toBe('');
    expect(salaryInput.value).toBe('USD 42000');
    expect(roles.textContent).toContain('> DATA RECEIVED (LOCAL ONLY)');
    expect(salary.textContent).not.toContain('> DATA RECEIVED');
    salarySubmit.click(); fixture.detectChanges();
    expect(salaryInput.value).toBe('');
    expect(salary.textContent).toContain('> DATA RECEIVED (LOCAL ONLY)');
    tick(2000); fixture.detectChanges();
    expect(roles.textContent).not.toContain('> DATA RECEIVED');
    expect(salary.textContent).not.toContain('> DATA RECEIVED');
    expect(rolesSubmit.disabled).toBeTrue();
    fixture.destroy();
  }));

  it('copies a verified-skills prompt and resets copy feedback independently', fakeAsync(() => {
    const clipboard = spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    const roles = page.querySelector('[aria-label="Eligible career roles"]') as HTMLElement;
    const salary = page.querySelector('[aria-label="Minimum possible salary"]') as HTMLElement;
    action(roles, 'Copy Prompt').click();
    flushMicrotasks(); fixture.detectChanges();
    expect(clipboard).toHaveBeenCalledWith(jasmine.stringMatching(/Checked.*do not claim eligibility without evidence/));
    expect(roles.textContent).toContain('[ Prompt Copied! ]');
    expect(salary.textContent).toContain('[ Copy Prompt ]');
    tick(2000); fixture.detectChanges();
    expect(roles.textContent).toContain('[ Copy Prompt ]');
    action(salary, 'Copy Prompt').click();
    flushMicrotasks(); fixture.detectChanges();
    expect(clipboard).toHaveBeenCalledWith(jasmine.stringMatching(/salary.*Checked.*currency/i));
    expect(salary.textContent).toContain('[ Prompt Copied! ]');
    fixture.destroy();
  }));

  it('keeps verified skills when curriculum enrichment is unavailable', () => {
    api.subjects.and.returnValue(throwError(() => new Error('offline')));
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('[role="alert"]')).toBeNull();
    expect(page.querySelector('.loadout-tier.t3')?.textContent).toContain('Checked');
    (page.querySelector('.loadout-tier.t3 button.rv-sk') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.rv-detail')?.textContent).toContain('Skill description not available');
    fixture.destroy();
  });

  it('does not claim a salary from an unchecked or unsourced result', () => {
    for (const check of [
      { ...jobCheck, status: 'PENDING' },
      { ...jobCheck, manualOverride: true },
      { ...jobCheck, postingCount: 0 },
      { ...jobCheck, sourceUrl: null },
      { ...jobCheck, sourceDate: null },
      { ...jobCheck, lowestSalary: '   ' },
    ]) {
      api.latestJobCheck.and.returnValue(of(check));
      const fixture = create();
      const card = (fixture.nativeElement as HTMLElement).querySelector('[aria-label="Minimum possible salary"]');
      expect(card?.textContent).toContain('Not available');
      fixture.destroy();
    }
  });

  it('reports skill read errors and allows a retry', () => {
    api.verifiedSkills.and.returnValue(throwError(() => new Error('offline')));
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('The request could not be completed.');
    expect(api.paths).not.toHaveBeenCalled();
    api.verifiedSkills.and.returnValue(of([verified]));
    (page.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.loadout-tier.t3')?.textContent).toContain('Checked');
    fixture.destroy();
  });

  it('cancels pending reads on retry and destruction', () => {
    const first = new Subject<CareerSkillResponse[]>();
    api.verifiedSkills.and.returnValue(first);
    const fixture = create();
    expect(first.observed).toBeTrue();
    api.verifiedSkills.and.returnValue(of([verified]));
    (fixture.componentInstance as unknown as { load: () => void }).load();
    fixture.detectChanges();
    expect(first.observed).toBeFalse();

    const pending = new Subject<JobCheckResponse | null>();
    api.latestJobCheck.and.returnValue(pending);
    (fixture.componentInstance as unknown as { load: () => void }).load();
    expect(pending.observed).toBeTrue();
    fixture.destroy();
    expect(pending.observed).toBeFalse();
  });

  it('excludes unverified and baseline skills without hiding valid skills', () => {
    api.verifiedSkills.and.returnValue(of([
      verified,
      { ...verified, id: 'baseline', skillName: 'Baseline', lockedBaseline: true },
      { ...verified, id: 'unverified', skillName: 'Unverified', verified: false },
    ]));
    const fixture = create();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.loadout-skills-head')?.textContent).toContain('1 verified');
    expect(page.querySelector('.loadout-tier.t3')?.textContent).toContain('Checked');
    expect(page.textContent).not.toContain('Baseline');
    expect(page.textContent).not.toContain('Unverified');
    fixture.destroy();
  });
});