import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Signup } from './signup';

describe('Signup', () => {
  let fixture: ComponentFixture<Signup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Signup],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Signup);
    fixture.detectChanges();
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
      password: 'password1',
      confirmPassword: 'password1',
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
      password: 'password1',
      confirmPassword: 'password2',
    });
    component.form.markAllAsTouched();
    fixture.detectChanges();

    expect(component.form.hasError('mismatch')).toBe(true);
    expect(component.confirmPasswordError()).toBe('Passwords do not match.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Passwords do not match.',
    );
  });

  it('shows the next-phase message on valid submit', () => {
    const component = fixture.componentInstance;
    component.form.setValue({
      name: 'Alex Landlord',
      email: 'landlord@example.com',
      password: 'password1',
      confirmPassword: 'password1',
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(component.submittedNotice()).toBe(
      'Account creation will be connected in the next implementation phase.',
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Account creation will be connected in the next implementation phase.',
    );
  });
});
