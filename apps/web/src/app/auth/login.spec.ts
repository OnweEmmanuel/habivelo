import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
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

  it('shows the next-phase message on valid submit', () => {
    const component = fixture.componentInstance;
    component.form.setValue({
      email: 'landlord@example.com',
      password: 'secret',
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(component.submittedNotice()).toBe(
      'Sign-in will be connected in the next implementation phase.',
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Sign-in will be connected in the next implementation phase.',
    );
  });

  it('shows a local forgot-password message without navigating', () => {
    fixture.componentInstance.showForgotPasswordMessage();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Password reset will be available when authentication is connected.',
    );
  });
});
