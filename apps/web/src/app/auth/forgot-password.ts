import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChildren,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import { AuthService } from '../core/auth.service';
import { FaIcon } from '../shared/fa-icon';
import { AUTH_ICONS } from './auth-icons';
import { AuthShell } from './auth-shell';
import { passwordRules, passwordsMatch, securePassword } from './password-rules';

type Step = 'email' | 'code' | 'password';

const CODE_LENGTH = 6;
/** How long to wait on the code step before suggesting typos or spam. */
export const NO_CODE_HINT_MS = 30_000;

/**
 * Forgotten password, all on one page: email a 6-digit code, enter it, set a new password,
 * and land signed in. No links to click and no leaving the page.
 */
@Component({
  selector: 'app-forgot-password',
  imports: [AuthShell, FaIcon, ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.scss',
})
export class ForgotPassword implements OnInit {
  protected readonly icons = AUTH_ICONS;
  private readonly fb = inject(FormBuilder);
  private readonly title = inject(Title);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly boxes = viewChildren<ElementRef<HTMLInputElement>>('digit');

  readonly step = signal<Step>('email');
  readonly email = signal('');
  readonly digits = signal<string[]>(Array(CODE_LENGTH).fill(''));
  readonly busy = signal(false);
  /** Problem with the current step, shown in a red callout. */
  readonly error = signal<string | null>(null);
  /** Neutral confirmation, such as "new code sent". */
  readonly info = signal<string | null>(null);
  readonly codeLocked = signal(false);
  readonly resendIn = signal(0);
  readonly expiresInMinutes = signal(15);
  /** Shown after a while on the code step, since we never reveal whether the email has an account. */
  readonly showNoCodeHint = signal(false);
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);

  readonly steps = [
    { key: 'email', label: 'Email' },
    { key: 'code', label: 'Code' },
    { key: 'password', label: 'New password' },
  ] as const;
  readonly stepIndex = computed(() => this.steps.findIndex((s) => s.key === this.step()));
  readonly codeSlots = Array.from({ length: CODE_LENGTH }, (_, i) => i);

  readonly emailForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  readonly passwordForm = this.fb.nonNullable.group(
    {
      password: ['', [Validators.required, securePassword]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  private countdown: ReturnType<typeof setInterval> | null = null;
  private hintTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stopCountdown();
      this.stopHintTimer();
    });
  }

  ngOnInit(): void {
    this.title.setTitle('Reset your password | Habivelo');

    // Sign in passes along whatever email was already typed.
    const email: unknown = typeof history !== 'undefined' ? history.state?.email : undefined;
    if (typeof email === 'string' && email) {
      this.emailForm.controls.email.setValue(email);
    }
  }

  /* Step 1: email */

  sendCode(): void {
    this.emailForm.markAllAsTouched();
    if (this.emailForm.invalid || this.busy()) {
      return;
    }
    const email = this.emailForm.controls.email.value.trim();
    this.busy.set(true);
    this.error.set(null);

    this.auth.requestPasswordResetCode(email).subscribe({
      next: (response) => {
        this.busy.set(false);
        this.email.set(email);
        this.expiresInMinutes.set(response.expires_in_minutes);
        this.startCountdown(response.resend_after_seconds);
        this.goToCode();
      },
      error: (error) => {
        this.busy.set(false);
        this.error.set(
          this.auth.extractErrorMessage(error, 'We could not send a code. Try again.'),
        );
      },
    });
  }

  emailError(): string | null {
    const control = this.emailForm.controls.email;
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

  /* Step 2: code */

  resendCode(): void {
    if (this.resendIn() > 0 || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.auth.requestPasswordResetCode(this.email()).subscribe({
      next: (response) => {
        this.busy.set(false);
        this.startCountdown(response.resend_after_seconds);
        this.goToCode();
        this.info.set(`New code sent to ${this.email()}.`);
      },
      error: (error) => {
        this.busy.set(false);
        this.error.set(
          this.auth.extractErrorMessage(error, 'We could not send a code. Try again.'),
        );
      },
    });
  }

  changeEmail(): void {
    this.stopCountdown();
    this.stopHintTimer();
    this.error.set(null);
    this.info.set(null);
    this.step.set('email');
  }

  onDigitInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    let typed = input.value.replace(/\D/g, '');
    // Typing over a box that already has a digit: keep the new one.
    if (typed.length === 2 && this.digits()[index]) {
      typed = typed.replace(this.digits()[index], '') || typed[1];
    }
    if (typed.length > 1) {
      // Phone autofill and some keyboards drop the whole code into one box.
      this.fillFrom(index, typed);
      return;
    }
    this.setDigit(index, typed);
    input.value = typed;
    if (typed && index < CODE_LENGTH - 1) {
      this.focusBox(index + 1);
    }
    this.verifyWhenComplete();
  }

  onDigitKeydown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.digits()[index] && index > 0) {
      event.preventDefault();
      this.setDigit(index - 1, '');
      this.focusBox(index - 1);
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.focusBox(index - 1);
    } else if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      event.preventDefault();
      this.focusBox(index + 1);
    }
  }

  onDigitPaste(index: number, event: ClipboardEvent): void {
    const pasted = (event.clipboardData?.getData('text') ?? '').replace(/\D/g, '');
    if (!pasted) {
      return;
    }
    event.preventDefault();
    this.fillFrom(pasted.length >= CODE_LENGTH ? 0 : index, pasted);
  }

  /* Step 3: new password */

  savePassword(): void {
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid || this.busy()) {
      return;
    }
    const email = this.email();
    const { password, confirmPassword } = this.passwordForm.getRawValue();
    this.busy.set(true);
    this.error.set(null);

    this.auth
      .resetPassword({
        email,
        code: this.digits().join(''),
        password,
        password_confirmation: confirmPassword,
      })
      .pipe(switchMap(() => this.auth.login(email, password)))
      .subscribe({
        next: () => {
          this.busy.set(false);
          void this.router.navigateByUrl('/app');
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.handleSaveError(error, email);
        },
      });
  }

  passwordRules() {
    return passwordRules(this.passwordForm.controls.password.value);
  }

  passwordError(): string | null {
    const control = this.passwordForm.controls.password;
    if (control.hasError('required') && control.touched) {
      return 'Enter a new password.';
    }
    if (control.hasError('insecure') && control.touched) {
      return 'Use at least 8 characters with upper, lower, and a number.';
    }
    return null;
  }

  confirmPasswordError(): string | null {
    const control = this.passwordForm.controls.confirmPassword;
    if (!(control.touched || control.dirty)) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Repeat your new password.';
    }
    if (this.passwordForm.hasError('mismatch')) {
      return 'Passwords do not match.';
    }
    return null;
  }

  /* Internals */

  private goToCode(): void {
    this.startHintTimer();
    this.digits.set(Array(CODE_LENGTH).fill(''));
    this.codeLocked.set(false);
    this.info.set(null);
    this.step.set('code');
    this.focusBox(0);
  }

  private setDigit(index: number, value: string): void {
    this.error.set(null);
    this.digits.update((digits) => digits.map((d, i) => (i === index ? value : d)));
  }

  private fillFrom(start: number, chars: string): void {
    this.error.set(null);
    const next = [...this.digits()];
    let last = start;
    for (let i = 0; i < chars.length && start + i < CODE_LENGTH; i++) {
      next[start + i] = chars[i];
      last = start + i;
    }
    this.digits.set(next);
    this.focusBox(Math.min(last + 1, CODE_LENGTH - 1));
    this.verifyWhenComplete();
  }

  private verifyWhenComplete(): void {
    const code = this.digits().join('');
    if (code.length !== CODE_LENGTH || this.busy() || this.codeLocked()) {
      return;
    }
    this.busy.set(true);
    this.auth.verifyPasswordResetCode(this.email(), code).subscribe({
      next: () => {
        this.busy.set(false);
        this.error.set(null);
        this.info.set(null);
        this.stopHintTimer();
        this.step.set('password');
        setTimeout(() => document.getElementById('reset-password')?.focus());
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.rejectCode(error);
      },
    });
  }

  private rejectCode(error: unknown): void {
    const locked = error instanceof HttpErrorResponse && error.error?.code_locked === true;
    this.codeLocked.set(locked);
    this.error.set(this.auth.extractErrorMessage(error, 'That code is incorrect or has expired.'));
    this.digits.set(Array(CODE_LENGTH).fill(''));
    if (!locked) {
      this.focusBox(0);
    }
  }

  private handleSaveError(error: unknown, email: string): void {
    if (!(error instanceof HttpErrorResponse)) {
      this.error.set('Something went wrong. Please try again.');
      return;
    }
    // The reset worked but signing in did not: send them to sign in with a note.
    if (error.url?.endsWith('/api/login')) {
      void this.router.navigate(['/login'], { queryParams: { email, reset: 1 } });
      return;
    }
    // Password rule problems stay on this step; a dead code sends them back for a new one.
    if (error.error?.errors?.password) {
      this.error.set(this.auth.extractErrorMessage(error));
      return;
    }
    this.step.set('code');
    this.rejectCode(error);
  }

  private focusBox(index: number): void {
    setTimeout(() => this.boxes()[index]?.nativeElement.focus());
  }

  private startCountdown(seconds: number): void {
    this.stopCountdown();
    this.resendIn.set(seconds);
    this.countdown = setInterval(() => {
      const left = this.resendIn() - 1;
      this.resendIn.set(Math.max(left, 0));
      if (left <= 0) {
        this.stopCountdown();
      }
    }, 1000);
  }

  private startHintTimer(): void {
    this.stopHintTimer();
    this.hintTimer = setTimeout(() => this.showNoCodeHint.set(true), NO_CODE_HINT_MS);
  }

  private stopHintTimer(): void {
    this.showNoCodeHint.set(false);
    if (this.hintTimer) {
      clearTimeout(this.hintTimer);
      this.hintTimer = null;
    }
  }

  private stopCountdown(): void {
    if (this.countdown) {
      clearInterval(this.countdown);
      this.countdown = null;
    }
  }
}
