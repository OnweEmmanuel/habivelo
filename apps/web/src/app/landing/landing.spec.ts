import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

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
});
