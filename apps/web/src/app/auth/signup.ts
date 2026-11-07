import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { FaIcon } from '../shared/fa-icon';
import { AUTH_ICONS } from './auth-icons';
import { AuthShell } from './auth-shell';
import { passwordRules, passwordsMatch, securePassword } from './password-rules';

@Component({
  selector: 'app-signup',
  imports: [AuthShell, FaIcon, ReactiveFormsModule, RouterLink],
  templateUrl: './signup.html',
  styleUrl: './signup.scss',
})
export class Signup implements OnInit {
  protected readonly icons = AUTH_ICONS;
  private readonly fb = inject(FormBuilder);
  private readonly title = inject(Title);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly submittedNotice = signal<string | null>(null);
  readonly submitting = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, securePassword]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  ngOnInit(): void {
    this.title.setTitle('Create account | Habivelo');

    // The landing page signup form passes the email through navigation state.
    const email: unknown = typeof history !== 'undefined' ? history.state?.email : undefined;
    if (typeof email === 'string' && email) {
      this.form.controls.email.setValue(email);
    }
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword.update((value) => !value);
  }

  onSubmit(): void {
    this.submittedNotice.set(null);
    this.form.markAllAsTouched();

    if (this.form.invalid || this.submitting()) {
      return;
    }

    const { name, email, password, confirmPassword } = this.form.getRawValue();
    this.submitting.set(true);

    this.auth
      .register({
        name,
        email,
        password,
        password_confirmation: confirmPassword,
      })
      .subscribe({
        next: (response) => {
          this.submitting.set(false);
          const sent = response.verification_email_sent !== false;
          void this.router.navigate(['/check-email'], {
            queryParams: sent ? { email } : { email, sent: 0 },
          });
        },
        error: (error) => {
          this.submitting.set(false);
          this.submittedNotice.set(this.auth.extractErrorMessage(error));
        },
      });
  }

  nameError(): string | null {
    const control = this.form.controls.name;
    if (!(control.touched || control.dirty)) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Full name is required.';
    }
    return null;
  }

  emailError(): string | null {
    const control = this.form.controls.email;
    if (!(control.touched || control.dirty)) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Email is required.';
    }
    if (control.hasError('email')) {
      return 'Enter a valid email address.';
    }
    return null;
  }

  passwordError(): string | null {
    const control = this.form.controls.password;
    if (control.hasError('required') && (control.touched || control.dirty)) {
      return 'Password is required.';
    }
    // Strength error after blur/submit; while typing the rules checklist shows progress instead.
    if (control.hasError('insecure') && control.touched) {
      return 'Use at least 8 characters with upper, lower, and a number.';
    }
    return null;
  }

  /** Live checklist under the password fields. */
  passwordRules() {
    return passwordRules(this.form.controls.password.value);
  }

  confirmPasswordError(): string | null {
    const control = this.form.controls.confirmPassword;
    if (!(control.touched || control.dirty || this.form.touched)) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Confirm your password.';
    }
    if (this.form.hasError('mismatch')) {
      return 'Passwords do not match.';
    }
    return null;
  }
}
