import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CareerSkillResponse, PathResponse, SectionResponse, SubjectResponse } from '../models/api.models';
import { LearningCards, SectionCards, SubjectCard } from './learning-cards.component';
import { learningSkills, pathPercent, sectionPercent } from './learning-cards';

describe('Raven learning cards', () => {
  const path: PathResponse = { id: 'p', code: 'AI', displayName: 'AI', description: 'Learn AI' };
  const subject: SubjectResponse = { id: 's', pathId: 'p', name: 'Machine Learning', fusion: null, difficulty: null,
    studyHours: null, pathPlacement: 'INSIDE', weight: 30, skills: [{ name: 'Statistics', tier: 'BASIC', description: 'Read data honestly' }] };
  const sections: SectionResponse[] = [
    { id: 'one', subjectId: 's', sectionOrder: 1, skillKey: 'statistics', skillName: 'Statistics', cleared: true, weight: 40, resourceUrls: ['https://example.com/guide.pdf'] },
    { id: 'two', subjectId: 's', sectionOrder: 2, skillKey: 'statistics', skillName: 'Statistics', cleared: false, weight: 60 },
  ];
  const verified: CareerSkillResponse[] = [{ id: 'v', sectionId: 'one', path: 'AI', skillName: 'Statistics', verified: true, lockedBaseline: false, verifiedAt: '' }];
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('calculates only complete weighted progress and never invents missing weights', () => {
    expect(sectionPercent(sections)).toBe(40);
    expect(pathPercent(path, [subject], sections)).toBe(40);
    expect(sectionPercent([{ ...sections[0], weight: null }])).toBeNull();
    expect(pathPercent(path, [subject], [])).toBeNull();
    expect(learningSkills([subject], verified, 'AI')[0].verified).toBeTrue();
    expect(learningSkills([subject], [{ ...verified[0], lockedBaseline: true }], 'AI')[0].verified).toBeFalse();
  });

  it('toggles the path and skill readout without losing the inline tier legend', () => {
    const fixture = TestBed.createComponent(LearningCards);
    fixture.componentRef.setInput('path', path); fixture.componentRef.setInput('subjects', [subject]);
    fixture.componentRef.setInput('sections', sections); fixture.componentRef.setInput('verified', verified);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.rv-col')).toBeNull();
    expect(root.querySelector('.rv-progress')?.getAttribute('aria-valuenow')).toBe('40');
    const title = root.querySelector('.rv-hd.title') as HTMLButtonElement;
    expect(title.getAttribute('aria-expanded')).toBe('false');
    title.click(); fixture.detectChanges();
    const panel = (label: string) => Array.from(root.querySelectorAll('.rv-block > .rv-hd'))
      .find(button => button.textContent?.includes(label)) as HTMLButtonElement;
    const skills = panel('Skills');
    const description = panel('Description');
    expect(skills.getAttribute('aria-expanded')).toBe('false');
    skills.click(); fixture.detectChanges();
    expect(root.textContent).toContain('$ inspect statistics');
    expect(root.textContent).toContain('Read data honestly');
    expect(root.querySelectorAll('.rv-legend .rv-sk').length).toBe(6);
    description.click(); fixture.detectChanges();
    expect(skills.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('.rv-chips')).toBeNull();
    expect(description.getAttribute('aria-expanded')).toBe('true');
    const finalBoss = panel('Final Boss');
    expect(finalBoss.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('app-mock-verification')).toBeNull();
    finalBoss.click(); fixture.detectChanges();
    expect(root.querySelector('app-mock-verification')).not.toBeNull();
    expect(root.querySelectorAll('.rv-card').length).toBe(1);
    finalBoss.click(); fixture.detectChanges();
    expect(root.querySelector('app-mock-verification')).toBeNull();
    title.click(); fixture.detectChanges();
    title.click(); fixture.detectChanges();
    expect(panel('Description').getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('.rv-chips')).toBeNull();
  });

  it('renders collapsible sections, verification status and safe expandable resources', () => {
    const card = TestBed.createComponent(SubjectCard);
    card.componentRef.setInput('subject', subject); card.componentRef.setInput('sections', sections);
    card.detectChanges();
    expect(card.nativeElement.querySelector('.rv-progress')?.getAttribute('aria-valuenow')).toBe('40');
    expect(card.nativeElement.querySelector('.rv-col')).toBeNull();
    const subjectTitle = card.nativeElement.querySelector('.rv-hd.title') as HTMLButtonElement;
    subjectTitle.click(); card.detectChanges();
    const subjectPanel = (label: string) => Array.from(card.nativeElement.querySelectorAll('.rv-block > .rv-hd') as NodeListOf<HTMLButtonElement>)
      .find(button => button.textContent?.includes(label))!;
    subjectPanel('Description').click(); card.detectChanges();
    expect(subjectPanel('Description').getAttribute('aria-expanded')).toBe('true');
    subjectPanel('Skills').click(); card.detectChanges();
    expect(subjectPanel('Description').getAttribute('aria-expanded')).toBe('false');
    expect(subjectPanel('Skills').getAttribute('aria-expanded')).toBe('true');
    subjectPanel('Sections').click(); card.detectChanges();
    expect(subjectPanel('Skills').getAttribute('aria-expanded')).toBe('false');
    expect(card.nativeElement.textContent).toContain('60%');
    subjectTitle.click(); card.detectChanges();
    subjectTitle.click(); card.detectChanges();
    expect(subjectPanel('Sections').getAttribute('aria-expanded')).toBe('false');
    const subjectBoss = Array.from(card.nativeElement.querySelectorAll('.rv-block > .rv-hd') as NodeListOf<HTMLButtonElement>)
      .find(button => button.textContent?.includes('Semi-Final Boss'))!;
    subjectBoss.click(); card.detectChanges();
    expect(card.nativeElement.querySelectorAll('.rv-card').length).toBe(1);
    expect(card.nativeElement.querySelector('app-mock-verification')).not.toBeNull();
    const fixture = TestBed.createComponent(SectionCards);
    fixture.componentRef.setInput('sections', [
      { ...sections[0], resourceUrls: ['https://example.com/guide.pdf', 'https://example.com/lesson.mp4', 'https://www.youtube.com/watch?v=ukzFI9rgwfU', 'javascript:alert(1)'] },
      sections[1],
    ]); fixture.componentRef.setInput('subject', subject);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('.rv-col').length).toBe(0);
    const firstTitle = root.querySelector('.rv-card:first-child .rv-hd.title') as HTMLButtonElement;
    firstTitle.click(); fixture.detectChanges();
    const sectionPanel = (label: string) => Array.from(root.querySelectorAll('.rv-card:first-child .rv-block > .rv-hd'))
      .find(button => button.textContent?.includes(label)) as HTMLButtonElement;
    sectionPanel('Description').click(); fixture.detectChanges();
    sectionPanel('Skills').click(); fixture.detectChanges();
    expect(sectionPanel('Description').getAttribute('aria-expanded')).toBe('false');
    sectionPanel('Resources').click(); fixture.detectChanges();
    expect(sectionPanel('Skills').getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('a[href="https://example.com/guide.pdf"]')?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(root.querySelector('iframe, embed')).toBeNull();
    expect(root.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(root.querySelector('.rv-card:first-child')?.textContent).toContain('Verified');
    expect(root.querySelector('.rv-card:last-child')?.textContent).toContain('Not verified');
    expect(root.querySelector('app-mock-verification')).toBeNull();
    const pdf = root.querySelector('.rv-res button') as HTMLButtonElement;
    pdf.click(); fixture.detectChanges();
    expect(root.querySelector('.rv-player-stage')?.textContent).toContain('Open the PDF');
    (root.querySelectorAll('.rv-res button')[1] as HTMLButtonElement).click(); fixture.detectChanges();
    expect(root.querySelector('video[controls]')?.getAttribute('src')).toBe('https://example.com/lesson.mp4');
    expect(root.querySelector('.rv-player-stage')).toBeNull();
    (root.querySelectorAll('.rv-res button')[2] as HTMLButtonElement).click(); fixture.detectChanges();
    const iframe = root.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/ukzFI9rgwfU?rel=0');
    expect(root.textContent).toContain('open it on YouTube');
    expect(root.querySelector('video')).toBeNull();
    sectionPanel('Quiz').click(); fixture.detectChanges();
    expect(root.querySelector('iframe')).toBeNull();
    expect(sectionPanel('Resources').getAttribute('aria-expanded')).toBe('false');
    firstTitle.click(); fixture.detectChanges();
    expect(root.querySelector('.rv-card:first-child .rv-col')).toBeNull();
    firstTitle.click(); fixture.detectChanges();
    expect(sectionPanel('Quiz').getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('iframe')).toBeNull();
    const quiz = sectionPanel('Quiz');
    quiz.click(); fixture.detectChanges();
    expect(quiz.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('.rv-card:first-child .rv-detail')).not.toBeNull();
    expect(root.querySelectorAll('.rv-card').length).toBe(2);
  });

  it('keeps open panels independent between section cards', () => {
    const fixture = TestBed.createComponent(SectionCards);
    fixture.componentRef.setInput('sections', sections); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const cards = root.querySelectorAll('.rv-card');
    (cards[0].querySelector('.rv-hd.title') as HTMLButtonElement).click();
    (cards[1].querySelector('.rv-hd.title') as HTMLButtonElement).click(); fixture.detectChanges();
    const panel = (card: Element, label: string) => Array.from(card.querySelectorAll('.rv-block > .rv-hd'))
      .find(button => button.textContent?.includes(label)) as HTMLButtonElement;
    panel(cards[0], 'Description').click(); fixture.detectChanges();
    panel(cards[1], 'Skills').click(); fixture.detectChanges();
    expect(panel(cards[0], 'Description').getAttribute('aria-expanded')).toBe('true');
    expect(panel(cards[1], 'Skills').getAttribute('aria-expanded')).toBe('true');
    panel(cards[0], 'Skills').click(); fixture.detectChanges();
    expect(panel(cards[0], 'Description').getAttribute('aria-expanded')).toBe('false');
    expect(panel(cards[1], 'Skills').getAttribute('aria-expanded')).toBe('true');
  });

  it('does not embed untrusted YouTube lookalikes or malformed video IDs', () => {
    const fixture = TestBed.createComponent(SectionCards);
    fixture.componentRef.setInput('sections', [{ ...sections[0], resourceUrls: [
      'https://www.youtube.com.evil.test/watch?v=ukzFI9rgwfU',
      'https://www.youtube.com/watch?v=ukzFI9rgwfU%22onload=alert(1)',
      'https://youtu.be/ukzFI9rgwfU',
    ] }]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    (root.querySelector('.rv-hd.title') as HTMLButtonElement).click(); fixture.detectChanges();
    (Array.from(root.querySelectorAll('.rv-block > .rv-hd')).find(button => button.textContent?.includes('Resources')) as HTMLButtonElement)
      .click(); fixture.detectChanges();
    expect(root.querySelectorAll('.rv-res button').length).toBe(1);
    (root.querySelector('.rv-res button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(root.querySelector('iframe')?.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/ukzFI9rgwfU?rel=0');
  });
});