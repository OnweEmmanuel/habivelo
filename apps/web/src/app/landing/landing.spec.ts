import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { Landing } from './landing';

describe('Landing', () => {
  let fixture: ComponentFixture<Landing>;

  beforeEach(async () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }),
    });

    await TestBed.configureTestingModule({
      imports: [Landing],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Landing);
    fixture.detectChanges();
  });

  it('renders the Habivelo landing page', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('For independent landlords');
    expect(text).toContain('Know what rent is due.');
    expect(text).toContain('Keep every tenant organised.');
  });

  it('exposes the expected section anchors', () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#features')).not.toBeNull();
    expect(root.querySelector('#product')).not.toBeNull();
    expect(root.querySelector('#how')).not.toBeNull();
    expect(root.querySelector('#cta')).not.toBeNull();
  });

  it('uses a single page heading', () => {
    const headings = fixture.debugElement.queryAll(By.css('h1'));
    expect(headings.length).toBe(1);
  });

  it('routes auth CTAs to login and signup', () => {
    const root = fixture.nativeElement as HTMLElement;
    const loginLinks = [...root.querySelectorAll('a[href="/login"]')];
    const signupLinks = [...root.querySelectorAll('a[href="/signup"]')];

    expect(loginLinks.length).toBeGreaterThan(0);
    expect(signupLinks.length).toBeGreaterThan(0);
    expect(loginLinks.some((link) => link.textContent?.includes('Sign in'))).toBe(true);
    expect(
      signupLinks.some((link) => link.textContent?.includes('Create your free account')),
    ).toBe(true);
    expect(signupLinks.some((link) => link.textContent?.includes('Start free'))).toBe(true);
  });

  it('links privacy and terms from the footer', () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('a[href="/privacy"]')).not.toBeNull();
    expect(root.querySelector('a[href="/terms"]')).not.toBeNull();
  });
});
