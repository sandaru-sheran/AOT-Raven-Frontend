import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LoginView } from './login/login.component';

async function waitForRequest(http: HttpTestingController, url: string) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const matches = http.match(url);
    if (matches.length) return matches[0];
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  fail(`Timed out waiting for ${url}`);
  throw new Error(`Timed out waiting for ${url}`);
}

describe('LoginView title configuration', () => {
  it('loads the title text and font size from the Angular asset', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(LoginView);
    fixture.componentInstance.setLayout('raven');
    fixture.detectChanges();

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('assets/theme.config.json').flush({
      titleText: 'Configured title', titleSub: 'Configured subtitle', titleFontSize: '4rem',
    });
    http.expectOne('/api/v1/health').flush({ status: 'UP' });
    (await waitForRequest(http, '/api/v1/auth/me')).flush({}, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    fixture.detectChanges();

    const asciiTitle = fixture.nativeElement.querySelector('.ascii-title') as HTMLElement;
    expect(asciiTitle.getAttribute('aria-label')).toBe('Configured title');
    expect(fixture.nativeElement.querySelector('#title-text')).toBeNull();
    expect(getComputedStyle(asciiTitle).overflowX).toBe('visible');
    expect(asciiTitle.scrollWidth).toBeLessThanOrEqual(asciiTitle.clientWidth);
    const diagnostic = fixture.nativeElement.querySelector('.history-line > .flex') as HTMLElement;
    expect(asciiTitle.scrollWidth).toBeGreaterThan(diagnostic.clientWidth * 0.9);
    const originalWidth = document.documentElement.style.width;
    try {
      document.documentElement.style.width = '375px';
      expect(asciiTitle.scrollWidth).toBeLessThanOrEqual(asciiTitle.clientWidth);
    } finally {
      document.documentElement.style.width = originalWidth;
    }

    const subtitle = fixture.nativeElement.querySelector('#title-sub') as HTMLElement;
    expect(subtitle.querySelector('span')?.textContent?.trim()).toBe('Configured subtitle');
    expect(subtitle.querySelector('.title-collective')?.textContent?.trim()).toBe('[ ELITE HACKER COLLECTIVE ]');
    expect(fixture.componentInstance.titleConfig().titleText).toBe('Configured title');
    fixture.componentInstance.setLayout('classic');
    fixture.detectChanges();
    const title = fixture.nativeElement.querySelector('#title-text') as HTMLElement;
    expect(title.textContent?.trim()).toBe('Configured title');
    expect(title.style.fontSize).toBe('4rem');
    expect(fixture.nativeElement.querySelector('.title-collective')).toBeNull();
    http.verify();
  });

  it('renders the landing header with the configured title and mission', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(LoginView);
    fixture.componentInstance.setLayout('raven');
    fixture.detectChanges();

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('assets/theme.config.json').flush({
      titleText: 'Configured title', titleSub: 'Configured subtitle', titleFontSize: '4rem',
    });
    http.expectOne('/api/v1/health').flush({ status: 'UP' });
    (await waitForRequest(http, '/api/v1/auth/me')).flush({}, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    fixture.componentInstance.setLayout('landing');
    fixture.detectChanges();
    const header = fixture.nativeElement.querySelector('header') as HTMLElement;
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img?.getAttribute('src')).toBe('assets/raven_landing.png');
    const banner = header.querySelector('pre.landing-ascii-title') as HTMLPreElement;
    expect(banner.classList.contains('mx-auto')).toBeTrue();
    expect(banner.classList.contains('w-fit')).toBeTrue();
    expect(banner.classList.contains('text-left')).toBeTrue();
    expect(banner.classList.contains('text-center')).toBeFalse();
    expect(banner.getAttribute('role')).toBe('img');
    expect(banner.getAttribute('aria-label')).toBe('Configured title');
    expect(banner.textContent).toBe(fixture.componentInstance.landingBanner);
    expect(banner.textContent?.split('\n')).toHaveSize(5);
    expect(header.querySelector('hr')?.classList.contains('opacity-70')).toBeTrue();
    expect(header.textContent).toContain('Configured subtitle');
    expect(header.textContent).toContain('[ ELITE HACKER COLLECTIVE ]');
    expect(header.textContent).toContain('01 / SYSTEM_MISSION');
    expect(header.textContent).toContain('Build the engineer you want to become.');
    expect(fixture.nativeElement.querySelector('.title-block')).toBeNull();
    http.verify();
  });

  it('renders boot diagnostics as flex rows with a dotted border instead of text dots', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(LoginView);
    fixture.detectChanges();

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('assets/theme.config.json').flush({
      titleText: 'Configured title', titleSub: 'Configured subtitle', titleFontSize: '4rem',
    });
    http.expectOne('/api/v1/health').flush({ status: 'UP' });
    (await waitForRequest(http, '/api/v1/auth/me')).flush({}, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('.history-line > .flex') as NodeListOf<HTMLElement>;
    expect(rows.length).toBe(3);
    expect(rows[0].textContent).toContain('[  OK  ]Auth & REST Gateway (/api/v1/health)');
    expect(rows[0].textContent).toMatch(/\d+ms/);
    expect(rows[1].textContent).toContain('Core Data Nodes (MySQL 8.0 / Flyway V1-V11)');
    expect(rows[1].textContent).toContain('ONLINE');
    expect(rows[2].textContent).toContain('LOCKED');
    for (const row of rows) {
      expect(row.querySelector('.border-dotted')).not.toBeNull();
      expect(row.textContent).not.toContain('.......');
    }

    http.expectNone('/api/v1/health');
    http.verify();
  });

  it('shows failure and neutral diagnostic values when the gateway is offline', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(LoginView);
    fixture.detectChanges();

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('assets/theme.config.json').flush({
      titleText: 'Configured title', titleSub: 'Configured subtitle', titleFontSize: '4rem',
    });
    http.expectOne('/api/v1/health').flush('Unavailable', { status: 503, statusText: 'Unavailable' });
    await fixture.whenStable();
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('.history-line > .flex') as NodeListOf<HTMLElement>;
    expect(rows.length).toBe(3);
    expect(rows[0].textContent).toContain('[ FAIL ]');
    expect(rows[0].textContent).toContain('OFFLINE');
    expect(rows[0].querySelector('.t-err')).not.toBeNull();
    expect(rows[1].textContent).toContain('UNVERIFIED');
    expect(rows[1].textContent).toContain('[ INFO ]');
    expect(rows[1].querySelector('.t-sys')).not.toBeNull();
    http.verify();
  });
});