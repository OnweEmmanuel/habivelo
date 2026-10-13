import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Signup } from './signup';

@Component({ selector: 'app-test-stub', template: '' })
class StubPage {}

describe('Signup', () => {
  let fixture: ComponentFixture<Signup>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Signup],
      providers: [
        provideRouter([{ path: 'check-email', component: StubPage }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Signup);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('renders the create-account page', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Start simply');
    expect(text).toContain('Create your Habivelo account');
  });

  it('keeps submit disabled until the form is valid', () => {
    const button = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);

    fixture.componentInstance.form.setValue({
      name: 'Alex Landlord',
      email: 'landlord@example.com',
      password: 'SecurePass1',
      confirmPassword: 'SecurePass1',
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
  });

  it('identifies a password confirmation mismatch', () => {
    const component = fixture.componentInstance;
    component.form.setValue({
      name: 'Alex Landlord',
      email: 'landlord@example.com',
      password: 'SecurePass1',
      confirmPassword: 'SecurePass2',
    });
    component.form.markAllAsTouched();
    fixture.detectChanges();

    expect(component.form.hasError('mismatch')).toBe(true);
    expect(component.confirmPasswordError()).toBe('Passwords do not match.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Passwords do not match.',
    );
  });

  it('posts registration payload on valid submit', () => {
    const component = fixture.componentInstance;
    component.form.setValue({
      name: 'Alex Landlord',
      email: 'landlord@example.com',
      password: 'SecurePass1',
      confirmPassword: 'SecurePass1',
    });
    component.onSubmit();

    const req = httpMock.expectOne('/api/register');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      name: 'Alex Landlord',
      email: 'landlord@example.com',
      password: 'SecurePass1',
      password_confirmation: 'SecurePass1',
    });
    req.flush({
      message: 'Account created.',
      email: 'landlord@example.com',
      verification_required: true,
    });
  });
});
