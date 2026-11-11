import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CommandRegistry } from './command-registry.service';

describe('Command parity registry', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('registers every shell workflow action', () => {
    const registry = TestBed.inject(CommandRegistry);
    for (const command of [
      'continue', 'path', 'subject', 'section', 'pack', 'prompt-pack', 'chat-import',
      'boss', 'quiz', 'audio', 'proof', 'reflect', 'career', 'job-check', 'cert',
      'encounter', 'video', 'prefs',
    ]) {
      expect(registry.has(command)).withContext(command).toBeTrue();
    }
  });
});
