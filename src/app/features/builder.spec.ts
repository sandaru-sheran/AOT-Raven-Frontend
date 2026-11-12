import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgModel } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AotrApi } from '../core/api/aotr-api';
import { ApiFailure } from '../core/api/api-error';
import { BuilderView } from './builder/builder.component';

describe('Builder workspace drafts', () => {
  const api = jasmine.createSpyObj<AotrApi>('AotrApi', [
    'buildPathPrompt', 'buildSubjectPrompt', 'buildSectionPrompt', 'importPath', 'importSubjects', 'importSections',
  ]);

  beforeEach(() => {
    api.importPath.and.returnValue(throwError(() => new ApiFailure('missing', 'The requested resource was not found.', 404, null, null)));
    api.importSubjects.and.returnValue(throwError(() => new ApiFailure('missing', 'The requested resource was not found.', 404, null, null)));
    api.importSections.and.returnValue(throwError(() => new ApiFailure('missing', 'The requested resource was not found.', 404, null, null)));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AotrApi, useValue: api }] });
  });

  function input(fixture: ComponentFixture<BuilderView>, form: HTMLFormElement, name: string, value: string): void {
    const field = form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement;
    const model = fixture.debugElement.queryAll(By.directive(NgModel))
      .find(element => element.nativeElement === field)?.injector.get(NgModel);
    if (!model) throw new Error(`Missing model: ${name}`);
    model.viewToModelUpdate(value);
  }

  function exportDraft(fixture: ComponentFixture<BuilderView>, form: HTMLFormElement): void {
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('exports all three standalone drafts as structured JSON without persisting them', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const forms = fixture.nativeElement.querySelectorAll('form') as NodeListOf<HTMLFormElement>;
    expect(forms.length).toBe(4);

    input(fixture, forms[0], 'pathCode', 'AI');
    input(fixture, forms[0], 'displayName', 'Artificial Intelligence');
    input(fixture, forms[0], 'pathDescription', 'A Path');
    input(fixture, forms[0], 'pathCertificates', 'Cert A\nCert B');
    exportDraft(fixture, forms[0]);
    const path = JSON.parse((fixture.nativeElement.querySelectorAll('textarea[readonly]')[0] as HTMLTextAreaElement).value);
    expect(path).toEqual(jasmine.objectContaining({ code: 'AI', displayName: 'Artificial Intelligence', description: 'A Path', relatedCertificates: ['Cert A', 'Cert B'], domain: 'IT' }));
    expect(path.capabilities).toContain('GITHUB_PROOF');

    input(fixture, forms[1], 'subjectPathCode', 'AI');
    input(fixture, forms[1], 'subjectName', 'Neural Networks');
    input(fixture, forms[1], 'subjectDescription', 'Learn networks');
    input(fixture, forms[1], 'quizPrompt', 'Quiz');
    input(fixture, forms[1], 'bossFightPrompt', 'Boss');
    input(fixture, forms[1], 'lore', 'Lore');
    input(fixture, forms[1], 'subjectCertificates', 'Cert A');
    Array.from(forms[1].querySelectorAll('button[type="button"]')).find(button => button.textContent?.includes('Add skill'))?.dispatchEvent(new Event('click'));
    fixture.detectChanges();
    expect(forms[1].querySelector('input[name="skillName0"]')).not.toBeNull();
    input(fixture, forms[1], 'skillName0', 'Training');
    exportDraft(fixture, forms[1]);
    const subject = JSON.parse((fixture.nativeElement.querySelectorAll('textarea[readonly]')[1] as HTMLTextAreaElement).value);
    expect(subject).toEqual(jasmine.objectContaining({ pathCode: 'AI', description: 'Learn networks', weight: 1, orderIndex: 0, skills: [{ name: 'Training', tier: 'BASIC' }], quizPrompt: 'Quiz', bossFightPrompt: 'Boss', lore: 'Lore', relatedCertificates: ['Cert A'] }));
    expect(subject.capabilities).toContain('LAB');

    input(fixture, forms[2], 'sectionSubjectId', 'subject-1');
    input(fixture, forms[2], 'sectionName', 'Introduction');
    input(fixture, forms[2], 'skillKey', 'train');
    input(fixture, forms[2], 'skillName', 'Training');
    input(fixture, forms[2], 'resourceUrls', 'https://example.com/resource');
    input(fixture, forms[2], 'optionalSkill', 'Bonus');
    exportDraft(fixture, forms[2]);
    const section = JSON.parse((fixture.nativeElement.querySelectorAll('textarea[readonly]')[2] as HTMLTextAreaElement).value);
    expect(section).toEqual(jasmine.objectContaining({ subjectId: 'subject-1', sectionName: 'Introduction', resourceUrls: ['https://example.com/resource'], optionalSkill: 'Bonus', orderIndex: 0 }));
    expect(section.verificationCapabilities).toContain('GITHUB_PROOF');
    expect(fixture.nativeElement.textContent).toContain('do not save to the Library');
  });

  it('uses lighter General capabilities and reports missing import backend as pending support', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const domain = fixture.nativeElement.querySelector('select[name="pathDomain"]') as HTMLSelectElement;
    domain.value = 'GENERAL'; domain.dispatchEvent(new Event('change')); fixture.detectChanges();
    const forms = fixture.nativeElement.querySelectorAll('form') as NodeListOf<HTMLFormElement>;
    input(fixture, forms[0], 'pathCode', 'MUSIC');
    input(fixture, forms[0], 'displayName', 'Music Theory');
    exportDraft(fixture, forms[0]);
    const path = JSON.parse((fixture.nativeElement.querySelectorAll('textarea[readonly]')[0] as HTMLTextAreaElement).value);
    expect(path.capabilities).not.toContain('GITHUB_PROOF');
    expect(path.capabilities).not.toContain('LAB');

    const paste = fixture.nativeElement.querySelector('textarea[name="pathPaste"]') as HTMLTextAreaElement;
    paste.value = JSON.stringify(path); paste.dispatchEvent(new Event('input')); fixture.detectChanges();
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(button => button.textContent?.includes('Import Path JSON'))?.click();
    fixture.detectChanges();
    expect(api.importPath).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Backend import endpoint is not available yet');
  });

  it('rejects invalid resource URLs before exporting', () => {
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const section = fixture.nativeElement.querySelectorAll('form')[2] as HTMLFormElement;
    input(fixture, section, 'sectionSubjectId', 'subject-1');
    input(fixture, section, 'sectionName', 'Introduction');
    input(fixture, section, 'skillKey', 'train');
    input(fixture, section, 'skillName', 'Training');
    input(fixture, section, 'resourceUrls', 'javascript:alert(1)');
    fixture.detectChanges();
    expect((section.querySelector('button[type="submit"], button:not([type])') as HTMLButtonElement).disabled).toBeTrue();
    section.dispatchEvent(new Event('submit')); fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('textarea[readonly]').length).toBe(0);
  });

  it('sends topic and brief to the backend prompt service', () => {
    api.buildPathPrompt.and.returnValue(of({ promptType: 'PATH', targetId: 'new', content: 'server prompt' }));
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const topic = fixture.nativeElement.querySelector('input[name="pathTopic"]') as HTMLInputElement;
    const brief = fixture.nativeElement.querySelector('textarea[name="pathBrief"]') as HTMLTextAreaElement;
    topic.value = 'Security'; topic.dispatchEvent(new Event('input'));
    brief.value = 'Build defensible systems'; brief.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(button => button.textContent?.includes('Request Backend Prompt'))?.click();
    fixture.detectChanges();
    expect(api.buildPathPrompt).toHaveBeenCalledWith(jasmine.objectContaining({ topic: 'Security', description: 'Build defensible systems' }));
    expect(fixture.nativeElement.textContent).toContain('prompt loaded from backend');
  });

  it('normalizes fenced JSON and rejects invalid curriculum without sending it', () => {
    api.importPath.calls.reset();
    api.importPath.and.returnValue(of({ id: 'p1', code: 'AI', displayName: 'AI' }));
    const fixture = TestBed.createComponent(BuilderView); fixture.detectChanges();
    const paste = fixture.nativeElement.querySelector('textarea[name="pathPaste"]') as HTMLTextAreaElement;
    paste.value = '```json\n{"code":"AI","displayName":"AI","description":"Learn","relatedCertificates":[]}\n```';
    paste.dispatchEvent(new Event('input')); fixture.detectChanges();
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(button => button.textContent?.includes('Import Path JSON'))?.click();
    fixture.detectChanges();
    expect(api.importPath).toHaveBeenCalledOnceWith(jasmine.objectContaining({ code: 'AI', relatedCertificates: [] }));
    paste.value = '{"code":"BAD"}'; paste.dispatchEvent(new Event('input')); fixture.detectChanges();
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(button => button.textContent?.includes('Import Path JSON'))?.click(); fixture.detectChanges();
    expect(api.importPath).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Path needs');
  });
});