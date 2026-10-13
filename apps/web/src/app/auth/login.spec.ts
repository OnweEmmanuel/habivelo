import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Login } from './login';

@Component({ selector: 'app-test-stub', template: '' })
class StubPage {}

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([{ path: 'app', component: StubPage }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('renders the sign-in page', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Welcome back');
    expect(text).toContain('Sign in to Habivelo');
  });

  it('keeps submit disabled until required fields are valid', () => {
    const button = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);

    fixture.componentInstance.form.setValue({
      email: 'not-an-email',
      password: 'secret',
    });
    fixture.detectChanges();
    expect(button.disabled).toBe(true);

    fixture.componentInstance.form.setValue({
      email: 'landlord@example.com',
      password: 'secret',
    });
    fixture.detectChanges();
    expect(button.disabled).toBe(false);
  });

  it('identifies an invalid email', () => {
    const component = fixture.componentInstance;
    component.form.controls.email.setValue('bad-email');
    component.form.controls.email.markAsTouched();
    fixture.detectChanges();

    expect(component.emailError()).toBe('Enter a valid email address.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Enter a valid email address.',
    );
  });

  it('posts credentials on valid submit', () => {
    const component = fixture.componentInstance;
    component.form.setValue({
      email: 'landlord@example.com',
      password: 'SecurePass1',
    });
    component.onSubmit();

    const req = httpMock.expectOne('/api/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      email: 'landlord@example.com',
      password: 'SecurePass1',
    });
    req.flush({
      token: 'test-token',
      token_type: 'Bearer',
      user: {
        id: 1,
        name: 'Landlord',
        email: 'landlord@example.com',
        email_verified_at: '2026-10-13T00:00:00Z',
        preferred_currency: 'NGN',
      },
    });
  });

  it('shows a local forgot-password message without navigating', () => {
    fixture.componentInstance.showForgotPasswordMessage();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Password reset will be available in a later release.',
    );
  });
});
