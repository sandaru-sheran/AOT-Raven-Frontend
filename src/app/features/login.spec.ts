import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';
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

describe('LoginView authentication flow', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  async function start() {
    const fixture = TestBed.createComponent(LoginView);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('assets/theme.config.json').flush({
      titleText: 'Title', titleSub: 'Subtitle', titleFontSize: '3rem',
    });
    http.expectOne('/api/v1/health').flush({ status: 'UP' });
    (await waitForRequest(http, '/api/v1/auth/me')).flush({}, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, http, view: fixture.componentInstance };
  }

  async function enter(view: LoginView, command: string) {
    view.currentCommand = command;
    await view.onEnter();
  }

  it('validates login input, retains password whitespace, and blocks duplicate requests', async () => {
    const { fixture, http, view } = await start();
    await enter(view, 'login');
    await enter(view, '  ');
    expect(view.state()).toBe('LOGIN_USER');
    await enter(view, 'alice');
    await enter(view, '  ');
    expect(view.state()).toBe('LOGIN_PASS');
    await enter(view, ' pass ');
    const request = http.expectOne('/api/v1/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ username: 'alice', email: 'alice', password: ' pass ' });
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('.cli-input') as HTMLInputElement).disabled).toBeTrue();
    await enter(view, 'pass-again');
    http.expectNone('/api/v1/auth/login');
    request.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(view.busy()).toBeFalse();
    expect(view.state()).toBe('INIT');
    expect(view.history().some(line => line.text.includes('ACCESS DENIED: Authentication is required.'))).toBeTrue();
    http.verify();
    fixture.destroy();
  });

  it('requires a hydrated session before redirecting after login', async () => {
    const { fixture, http, view } = await start();
    await enter(view, 'login');
    await enter(view, 'alice');
    await enter(view, 'secret');
    http.expectOne('/api/v1/auth/login').flush(null);
    http.expectOne('/api/v1/auth/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(view.busy()).toBeFalse();
    expect(view.state()).toBe('INIT');
    expect(view.history().some(line => line.text.includes('Session hydration failed.'))).toBeTrue();
    http.verify();
    fixture.destroy();
  });

  it('validates registration email and submits the correct fields', async () => {
    const { fixture, http, view } = await start();
    await enter(view, 'register');
    await enter(view, 'ab');
    expect(view.state()).toBe('REG_USER');
    await enter(view, 'alice');
    await enter(view, 'invalid');
    expect(view.state()).toBe('REG_EMAIL');
    await enter(view, 'alice@example.org');
    await enter(view, ' ');
    expect(view.state()).toBe('REG_PASS');
    await enter(view, ' secret ');
    const request = http.expectOne('/api/v1/auth/register');
    expect(request.request.body).toEqual({ username: 'alice', email: 'alice@example.org', password: ' secret ' });
    request.flush({}, { status: 409, statusText: 'Conflict' });
    expect(view.busy()).toBeFalse();
    expect(view.state()).toBe('INIT');
    http.verify();
    fixture.destroy();
  });

  it('redirects after successful hydration and cancels pending navigation on destroy', async () => {
    const { fixture, http, view } = await start();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    await enter(view, 'login');
    await enter(view, 'alice');
    await enter(view, 'secret');
    http.expectOne('/api/v1/auth/login').flush(null);
    http.expectOne('/api/v1/auth/me').flush({ userId: '1', email: 'alice@example.org', accessTokenExpiresAt: '2099-01-01T00:00:00Z' });
    expect(view.busy()).toBeTrue();
    expect(view.history().some(line => line.text.includes('ACCESS GRANTED.'))).toBeTrue();
    fixture.destroy();
    await new Promise(resolve => setTimeout(resolve, 550));
    expect(navigate).not.toHaveBeenCalled();
    http.verify();
  });
});