import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgModel } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { AotrApi } from '../core/api/aotr-api';
import { PathResponse, SectionResponse, SubjectResponse } from '../shared/models/api.models';
import { ApiFailure } from '../core/api/api-error';
import { BuilderView } from './builder/builder.component';

describe('The Forge manual entry', () => {
  const api = jasmine.createSpyObj<AotrApi>('AotrApi', ['importPath', 'paths', 'importSubjects', 'importSections']);

  beforeEach(() => {
    api.importPath.calls.reset(); api.paths.calls.reset(); api.importSubjects.calls.reset(); api.importSections.calls.reset();
    api.importPath.and.returnValue(of({ id: 'path-1' } as PathResponse));
    api.paths.and.returnValue(of([{ id: 'path-1', code: 'AI' } as PathResponse]));
    api.importSubjects.and.returnValue(of([{ id: 's1' } as SubjectResponse]));
    api.importSections.and.returnValue(of([{ id: 'section-1' } as SectionResponse]));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AotrApi, useValue: api }] });
  });

  function input(fixture: ComponentFixture<BuilderView>, form: HTMLFormElement, name: string, value: string): void {
    const field = form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement;
    const model = fixture.debugElement.queryAll(By.directive(NgModel))
      .find(element => element.nativeElement === field)?.injector.get(NgModel);
    if (!model) throw new Error(`Missing model: ${name}`);
    model.viewToModelUpdate(value);
    fixture.detectChanges();
  }

  function openPanel(fixture: ComponentFixture<BuilderView>, name: 'Path' | 'Subject' | 'Section'): HTMLFormElement {
    const button = Array.from(fixture.nativeElement.querySelectorAll('h2 > button') as NodeListOf<HTMLButtonElement>)
      .find(item => item.textContent?.includes(`Add ${name}`));
    if (!button) throw new Error(`Missing Add ${name} accordion`);
    button.click(); fixture.detectChanges();
    return fixture.nativeElement.querySelector(`#forge-${name.toLowerCase()}-content form`);
  }

  function save(fixture: ComponentFixture<BuilderView>, form: HTMLFormElement): void {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  it('starts collapsed and removes AI generation, JSON import/export, and certificate admin controls', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toBe('The Forge');
    expect(fixture.nativeElement.querySelectorAll('form').length).toBe(0);
    expect(fixture.nativeElement.querySelectorAll('h2 > button[aria-expanded="false"]').length).toBe(3);
    expect(fixture.nativeElement.querySelectorAll('.workspace-card--topic').length).toBe(1);
    expect(fixture.nativeElement.querySelectorAll('.workspace-card:not(.workspace-card--topic)').length).toBe(3);
    for (const name of ['Path', 'Subject', 'Section'] as const) {
      const button = Array.from(fixture.nativeElement.querySelectorAll('h2 > button') as NodeListOf<HTMLButtonElement>)
        .find(item => item.textContent?.includes(`Add ${name}`))!;
      const chevron = button.querySelector('.rv-chev') as HTMLElement;
      expect(chevron.textContent).toBe('›');
      expect(chevron.classList.contains('open')).toBeFalse();
      const form = openPanel(fixture, name);
      expect(button.getAttribute('aria-expanded')).toBe('true');
      expect(chevron.classList.contains('open')).toBeTrue();
      const saveButton = form.querySelector('button[type="submit"], button:not([type])') as HTMLButtonElement;
      expect(saveButton.textContent).toContain('[ SAVE RECORD ]');
      expect(saveButton.classList.contains('rv-btn')).toBeTrue();
      expect(form.querySelector('textarea[readonly], textarea[name$="Paste"]')).toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain('Copy Prompt');
      openPanel(fixture, name);
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(chevron.classList.contains('open')).toBeFalse();
    }
    expect(fixture.nativeElement.textContent).not.toContain('Certificate evidence submitted');
  });

  it('saves Path through the structured import endpoint with trimmed metadata', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const form = openPanel(fixture, 'Path');
    for (const field of ['pathCode', 'displayName', 'pathDescription', 'pathCertificates', 'pathDomain']) {
      expect(form.elements.namedItem(field)).not.toBeNull();
    }
    expect(form.textContent).toContain('GITHUB_PROOF');
    input(fixture, form, 'pathCode', 'AI'); input(fixture, form, 'displayName', 'Artificial Intelligence');
    input(fixture, form, 'pathCertificates', ' Cert A \n\nCert B');
    save(fixture, form);
    expect(api.importPath).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      code: 'AI', displayName: 'Artificial Intelligence', relatedCertificates: ['Cert A', 'Cert B'],
    }));
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain('Path record saved');
  });

  it('saves a Subject through its parent Path code with typed skills and capability selections', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const form = openPanel(fixture, 'Subject');
    input(fixture, form, 'subjectPathCode', 'AI'); input(fixture, form, 'subjectName', 'Foundations');
    input(fixture, form, 'subjectCertificates', 'Cert A\nCert B');
    (form.querySelector('button[type="button"]') as HTMLButtonElement).click(); fixture.detectChanges();
    const skill = form.querySelector('input[name="skillName0"]') as HTMLInputElement;
    skill.value = 'Reasoning'; skill.dispatchEvent(new Event('input')); fixture.detectChanges();
    const github = Array.from(form.querySelectorAll('label')).find(label => label.textContent?.includes('GITHUB_PROOF'))?.querySelector('input') as HTMLInputElement;
    github.click(); fixture.detectChanges();
    save(fixture, form);
    expect(api.paths).toHaveBeenCalledTimes(1);
    expect(api.importSubjects).toHaveBeenCalledOnceWith('path-1', [jasmine.objectContaining({
      name: 'Foundations', skills: [{ name: 'Reasoning', tier: 'BASIC', description: null }],
      relatedCertificates: ['Cert A', 'Cert B'], capabilities: ['GITHUB_PROOF'],
    })]);
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain('Subject record saved');
  });

  it('saves a Section with parent ID, URL list and separate proof flags', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const form = openPanel(fixture, 'Section');
    input(fixture, form, 'sectionSubjectId', 'subject-1');
    input(fixture, form, 'sectionName', 'Introduction');
    input(fixture, form, 'skillKey', 'train'); input(fixture, form, 'skillName', 'Training');
    input(fixture, form, 'resourceUrls', 'https://example.com/one\nhttps://example.com/two');
    const proof = form.elements.namedItem('githubProofRequired') as HTMLInputElement;
    const proofModel = fixture.debugElement.queryAll(By.directive(NgModel))
      .find(element => element.nativeElement === proof)?.injector.get(NgModel);
    proofModel?.viewToModelUpdate(true); fixture.detectChanges();
    save(fixture, form);
    expect(api.importSections).toHaveBeenCalledOnceWith('subject-1', [jasmine.objectContaining({
      sectionName: 'Introduction', skillKey: 'train', sectionOrder: 1, resourceUrls: ['https://example.com/one', 'https://example.com/two'],
      labRequired: false, githubProofRequired: true,
    })]);
  });

  it('rejects invalid resource URLs and surfaces backend errors', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const form = openPanel(fixture, 'Section');
    input(fixture, form, 'sectionSubjectId', 'subject-1');
    input(fixture, form, 'sectionName', 'Introduction');
    input(fixture, form, 'skillKey', 'train'); input(fixture, form, 'skillName', 'Training');
    input(fixture, form, 'resourceUrls', 'javascript:alert(1)');
    save(fixture, form);
    expect(api.importSections).not.toHaveBeenCalled();
    expect(form.textContent).toContain('HTTP or HTTPS');
    input(fixture, form, 'resourceUrls', 'https://example.com');
    api.importSections.and.returnValue(throwError(() => new ApiFailure('missing', 'The requested resource was not found.', 404, null, null)));
    save(fixture, form);
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('not found');
  });

  it('does not import a Subject without a matching parent path', () => {
    api.paths.and.returnValue(of([]));
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const form = openPanel(fixture, 'Subject');
    input(fixture, form, 'subjectPathCode', 'MISSING'); input(fixture, form, 'subjectName', 'Foundations');
    save(fixture, form);
    expect(api.importSubjects).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('was not found');
    expect((form.querySelector('button:not([type])') as HTMLButtonElement).disabled).toBeFalse();
  });

  it('reports Path import failures and permits retry without losing the draft', () => {
    api.importPath.and.returnValue(throwError(() => new ApiFailure('network', 'The API could not be reached.', 0, null, null)));
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const form = openPanel(fixture, 'Path');
    input(fixture, form, 'pathCode', 'AI'); input(fixture, form, 'displayName', 'AI');
    save(fixture, form);
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('could not be reached');
    expect((fixture.componentInstance as unknown as { path: { code: string } }).path.code).toBe('AI');
    api.importPath.and.returnValue(of({ id: 'path-1' } as PathResponse));
    save(fixture, form);
    expect(api.importPath).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain('Path record saved');
  });

  it('blocks duplicate imports during a pending request and cancels it on destruction', () => {
    const pending = new Subject<PathResponse>();
    api.importPath.and.returnValue(pending.asObservable());
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const form = openPanel(fixture, 'Path');
    input(fixture, form, 'pathCode', 'AI'); input(fixture, form, 'displayName', 'AI');
    save(fixture, form);
    expect((form.querySelector('button:not([type])') as HTMLButtonElement).disabled).toBeTrue();
    save(fixture, form);
    expect(api.importPath).toHaveBeenCalledTimes(1);
    expect(pending.observed).toBeTrue();
    fixture.destroy();
    expect(pending.observed).toBeFalse();
  });

  it('requires a Section name and rejects URLs containing credentials', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const form = openPanel(fixture, 'Section');
    input(fixture, form, 'sectionSubjectId', 'subject-1');
    input(fixture, form, 'skillKey', 'train'); input(fixture, form, 'skillName', 'Training');
    save(fixture, form);
    expect(api.importSections).not.toHaveBeenCalled();
    input(fixture, form, 'sectionName', 'Introduction');
    input(fixture, form, 'resourceUrls', 'https://user:secret@example.com/path');
    save(fixture, form);
    expect(api.importSections).not.toHaveBeenCalled();
  });

  it('preserves entered data while switching between collapsed panels', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const form = openPanel(fixture, 'Path');
    input(fixture, form, 'pathCode', 'SEC');
    fixture.detectChanges();
    openPanel(fixture, 'Subject');
    expect(fixture.nativeElement.querySelector('#forge-path-content')).toBeNull();
    openPanel(fixture, 'Path');
    expect((fixture.componentInstance as unknown as { path: { code: string } }).path.code).toBe('SEC');
    openPanel(fixture, 'Path');
    expect(fixture.nativeElement.querySelectorAll('form').length).toBe(0);
  });
});