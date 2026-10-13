import { Component, OnInit, inject, signal } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AuthShell } from './auth-shell';

@Component({
  selector: 'app-login',
  imports: [AuthShell, ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly title = inject(Title);

  readonly showPassword = signal(false);
  readonly submittedNotice = signal<string | null>(null);
  readonly forgotNotice = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.title.setTitle('Sign in | Habivelo');
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }

  showForgotPasswordMessage(): void {
    this.forgotNotice.set(
      'Password reset will be available when authentication is connected.',
    );
  }

  onSubmit(): void {
    this.submittedNotice.set(null);
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    this.submittedNotice.set(
      'Sign-in will be connected in the next implementation phase.',
    );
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
