import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService, authErrorIsVerificationRequired } from '../core/auth.service';
import { FaIcon } from '../shared/fa-icon';
import { AUTH_ICONS } from './auth-icons';
import { AuthShell } from './auth-shell';

@Component({
  selector: 'app-login',
  imports: [AuthShell, FaIcon, ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login implements OnInit {
  protected readonly icons = AUTH_ICONS;
  private readonly fb = inject(FormBuilder);
  private readonly title = inject(Title);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly showPassword = signal(false);
  readonly submittedNotice = signal<string | null>(null);
  readonly successNotice = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly verificationEmail = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.title.setTitle('Sign in | Habivelo');

    const email = this.route.snapshot.queryParamMap.get('email');
    if (email) {
      this.form.patchValue({ email });
    }

    if (this.route.snapshot.queryParamMap.get('verified') === '1') {
      this.successNotice.set('Email verified. You can sign in now.');
    }
    if (this.route.snapshot.queryParamMap.get('reset') === '1') {
      this.successNotice.set('Password updated. Sign in with your new password.');
    }
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }

  resendVerification(): void {
    const email = this.verificationEmail();
    if (!email) {
      return;
    }
    this.auth.resendVerification(email).subscribe({
      next: (response) => this.submittedNotice.set(response.message),
      error: (error) => this.submittedNotice.set(this.auth.extractErrorMessage(error)),
    });
  }

  onSubmit(): void {
    this.submittedNotice.set(null);
    this.verificationEmail.set(null);
    this.form.markAllAsTouched();

    if (this.form.invalid || this.submitting()) {
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.submitting.set(true);

    this.auth.login(email, password).subscribe({
      next: () => {
        this.submitting.set(false);
        void this.router.navigateByUrl('/app');
      },
      error: (error) => {
        this.submitting.set(false);
        if (authErrorIsVerificationRequired(error)) {
          this.verificationEmail.set(error.error?.email ?? email);
          this.submittedNotice.set(this.auth.extractErrorMessage(error));
          return;
        }
        this.submittedNotice.set(this.auth.extractErrorMessage(error, 'Unable to sign in.'));
      },
    });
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
    if (!(control.touched || control.dirty)) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Password is required.';
    }
    return null;
  }
}
