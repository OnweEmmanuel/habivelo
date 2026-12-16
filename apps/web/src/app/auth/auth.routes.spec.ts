import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { routes } from '../app.routes';

describe('Auth routes', () => {
  let router: Router;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient()],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  it('resolves the login route', async () => {
    await router.navigateByUrl('/login');
    expect(router.url).toBe('/login');
  });

  it('resolves the signup route', async () => {
    await router.navigateByUrl('/signup');
    expect(router.url).toBe('/signup');
  });

  it('keeps the development health route available', async () => {
    await router.navigateByUrl('/_dev/health');
    expect(router.url).toBe('/_dev/health');
  });

  it('redirects unauthenticated visitors from the workspace to login', async () => {
    await router.navigateByUrl('/app');
    expect(router.url).toBe('/login');
  });
});
