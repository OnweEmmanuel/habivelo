import { Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { AuthShell } from './auth-shell';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  if (!password || !confirmPassword) {
    return null;
  }
  return password === confirmPassword ? null : { mismatch: true };
}

function securePassword(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');
  if (!value) {
    return null;
  }
  const ok =
    value.length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value);
  return ok ? null : { insecure: true };
}

@Component({
  selector: 'app-signup',
  imports: [AuthShell, ReactiveFormsModule, RouterLink],
  templateUrl: './signup.html',
  styleUrl: './signup.scss',
})
export class Signup implements OnInit {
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
        next: () => {
          this.submitting.set(false);
          void this.router.navigate(['/check-email'], { queryParams: { email } });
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
    // Strength rules after blur/submit; while typing we show the hint instead.
    if (control.hasError('insecure') && control.touched) {
      return 'Use at least 8 characters with upper, lower, and a number.';
    }
    return null;
  }

  showPasswordHint(): boolean {
    const control = this.form.controls.password;
    return control.dirty && !!control.value && control.invalid && !this.passwordError();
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
