import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Health } from './health';

describe('Health', () => {
  let fixture: ComponentFixture<Health>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Health],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Health);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('shows a loading state before the API responds', () => {
    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement | null;
    expect(status?.textContent).toContain('Checking API health.');

    http.expectOne('/api/health').flush({
      status: 'ok',
      application: 'habivelo-api',
    });
  });

  it('shows the API status when the health check succeeds', async () => {
    fixture.detectChanges();

    http.expectOne('/api/health').flush({
      status: 'ok',
      application: 'habivelo-api',
    });
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Habivelo');
    expect(text).toContain('Development stack is running.');
    expect(text).toContain('API status: ok (habivelo-api).');
  });

  it('shows an error state when the health check fails', async () => {
    fixture.detectChanges();

    http.expectOne('/api/health').flush('unavailable', {
      status: 503,
      statusText: 'Service Unavailable',
    });
    await fixture.whenStable();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement | null;
    expect(alert?.textContent).toContain('API health check failed.');
  });
});
