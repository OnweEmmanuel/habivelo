import { Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AuthShell } from './auth-shell';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  if (!password || !confirmPassword) {
    return null;
  }
  return password === confirmPassword ? null : { mismatch: true };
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

  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly submittedNotice = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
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

    if (this.form.invalid) {
      return;
    }

    this.submittedNotice.set(
      'Account creation will be connected in the next implementation phase.',
    );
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
    if (!(control.touched || control.dirty)) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Password is required.';
    }
    if (control.hasError('minlength')) {
      return 'Password must be at least 8 characters.';
    }
    return null;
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
