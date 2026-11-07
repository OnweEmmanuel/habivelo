import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { Landing } from './landing';

describe('Landing', () => {
  let fixture: ComponentFixture<Landing>;
  let root: HTMLElement;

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
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
  });

  it('renders the hero headline as one accessible heading', () => {
    const headings = fixture.debugElement.queryAll(By.css('h1'));
    expect(headings.length).toBe(1);
    expect(headings[0].nativeElement.getAttribute('aria-label')).toBe(
      'Rent day, without the chase.',
    );
    expect(root.textContent).toContain('For landlords');
  });

  it('exposes the section anchors the nav links to', () => {
    for (const id of ['top', 'problem', 'features', 'how', 'pricing', 'faq', 'start']) {
      expect(root.querySelector(`#${id}`)).not.toBeNull();
    }
  });

  it('routes auth CTAs to login and signup', () => {
    const loginLinks = [...root.querySelectorAll('a[href="/login"]')];
    const signupLinks = [...root.querySelectorAll('a[href="/signup"]')];

    expect(loginLinks.some((link) => link.textContent?.includes('Sign in'))).toBe(true);
    expect(signupLinks.some((link) => link.textContent?.includes('Start free'))).toBe(true);
  });

  it('shows the three plans with their real limits, paid ones as coming soon', () => {
    const pricing = root.querySelector('#pricing')?.textContent ?? '';
    expect(pricing).toContain('1 property');
    expect(pricing).toContain('Up to 3 tenants and 3 active agreements');
    expect(pricing).toContain('Automatic email reminders');
    expect(pricing).toContain('Up to 5 properties');
    expect(pricing).toContain('WhatsApp reminders as well as email');
    expect(pricing).toContain('Portfolio');
    expect(pricing.match(/Coming soon/g)?.length).toBe(2);
  });

  it('opens and closes FAQ answers', () => {
    const button = root.querySelector<HTMLButtonElement>('#faq button')!;
    expect(button.getAttribute('aria-expanded')).toBe('false');

    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');

    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('validates the closing signup email before leaving the page', () => {
    const form = root.querySelector<HTMLFormElement>('#start form')!;
    const input = form.querySelector<HTMLInputElement>('input[type="email"]')!;

    form.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
    expect(form.textContent).toContain('Enter your email address');
    expect(input.getAttribute('aria-invalid')).toBe('true');

    input.value = 'landlord@';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
    expect(form.textContent).toContain('That email looks incomplete');
  });

  it('links privacy and terms from the footer', () => {
    expect(root.querySelector('a[href="/privacy"]')).not.toBeNull();
    expect(root.querySelector('a[href="/terms"]')).not.toBeNull();
  });
});
