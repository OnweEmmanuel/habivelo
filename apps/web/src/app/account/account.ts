import { Component, OnInit, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';

import { AccountSnapshot, AuthService } from '../core/auth.service';
import {
  faBell,
  faBuildingColumns,
  faCheck,
  faCircleExclamation,
  faCrown,
  faLock,
  faUser,
} from '@fortawesome/free-solid-svg-icons';

import { passwordRules, securePassword } from '../auth/password-rules';
import { FaIcon } from '../shared/fa-icon';
import { PLAN_TIERS } from '../shared/plans';
import { ToastService } from '../shared/toast.service';

@Component({
  selector: 'app-account',
  imports: [ReactiveFormsModule, FaIcon],
  templateUrl: './account.html',
  styleUrl: './account.scss',
})
export class Account implements OnInit {
  private readonly title = inject(Title);
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  readonly loading = signal(true);
  readonly account = signal<AccountSnapshot | null>(null);
  readonly savingProfile = signal(false);
  readonly savingPayment = signal(false);
  readonly savingReminders = signal(false);
  readonly savingPassword = signal(false);
  readonly whatsappNotice = signal(false);

  protected readonly icons = {
    reminders: faBell,
    bank: faBuildingColumns,
    check: faCheck,
    warn: faCircleExclamation,
    crown: faCrown,
    lock: faLock,
    user: faUser,
  };

  protected readonly tiers = PLAN_TIERS;

  /** Settings sections, in page order, for the side navigation. */
  protected readonly sections = [
    { id: 'profile', label: 'Profile', icon: faUser },
    { id: 'plan', label: 'Plan', icon: faCrown },
    { id: 'payment', label: 'Payment details', icon: faBuildingColumns },
    { id: 'reminders', label: 'Reminders', icon: faBell },
    { id: 'security', label: 'Password', icon: faLock },
  ];

  readonly profileForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
  });

  readonly paymentForm = this.fb.nonNullable.group({
    bank_name: ['', [Validators.maxLength(255)]],
    account_name: ['', [Validators.maxLength(255)]],
    account_number: ['', [Validators.maxLength(64)]],
    payment_note: ['', [Validators.maxLength(500)]],
  });

  readonly remindersForm = this.fb.nonNullable.group({
    email_rent_reminders: [true],
  });

  readonly passwordForm = this.fb.nonNullable.group({
    current_password: ['', [Validators.required]],
    password: ['', [Validators.required, securePassword]],
    password_confirmation: ['', [Validators.required]],
  });

  private readonly newPassword = toSignal(this.passwordForm.controls.password.valueChanges, {
    initialValue: '',
  });

  protected rules(): ReturnType<typeof passwordRules> {
    return passwordRules(this.newPassword() ?? '');
  }

  protected initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return (
      (parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
    ).toUpperCase();
  }

  protected atLimit(used: number, max: number | null): boolean {
    return max !== null && used >= max;
  }

  protected usage(used: number, max: number | null): number {
    return max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  }

  /** True when no payment details are saved, so reminder emails fall back to sample ones. */
  protected paymentMissing(): boolean {
    const p = this.account()?.payment;
    return !p?.bank_name && !p?.account_number;
  }

  protected scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  ngOnInit(): void {
    this.title.setTitle('Account | Habivelo');
    this.load();
  }

  /** Jump to a section when linked with a fragment, e.g. /app/account#plan from the sidebar. */
  private scrollToFragment(): void {
    const fragment = this.route.snapshot.fragment;
    if (fragment) {
      setTimeout(() => this.scrollTo(fragment));
    }
  }

  protected load(): void {
    this.loading.set(true);
    this.auth.getAccount().subscribe({
      next: (account) => {
        this.applyAccount(account);
        this.loading.set(false);
        this.scrollToFragment();
      },
      error: (error) => {
        this.toast.danger(this.auth.extractErrorMessage(error, 'Unable to load account.'));
        this.loading.set(false);
      },
    });
  }

  protected saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.savingProfile.set(true);
    this.auth.updateProfile(this.profileForm.getRawValue().name.trim()).subscribe({
      next: (account) => {
        this.applyAccount(account);
        this.toast.success('Profile updated.');
        this.savingProfile.set(false);
      },
      error: (error) => {
        this.toast.danger(this.auth.extractErrorMessage(error, 'Unable to update profile.'));
        this.savingProfile.set(false);
      },
    });
  }

  protected savePayment(): void {
    if (this.paymentForm.invalid) {
      this.paymentForm.markAllAsTouched();
      return;
    }

    const values = this.paymentForm.getRawValue();
    this.savingPayment.set(true);
    this.auth
      .updatePayment({
        bank_name: values.bank_name.trim() || null,
        account_name: values.account_name.trim() || null,
        account_number: values.account_number.trim() || null,
        payment_note: values.payment_note.trim() || null,
      })
      .subscribe({
        next: (account) => {
          this.applyAccount(account);
          this.toast.success('Payment details updated.');
          this.savingPayment.set(false);
        },
        error: (error) => {
          this.toast.danger(
            this.auth.extractErrorMessage(error, 'Unable to update payment details.'),
          );
          this.savingPayment.set(false);
        },
      });
  }

  protected saveEmailReminders(): void {
    const enabled = this.remindersForm.getRawValue().email_rent_reminders;
    this.savingReminders.set(true);
    this.auth.updateReminders({ email_rent_reminders: enabled }).subscribe({
      next: (account) => {
        this.applyAccount(account);
        this.toast.success(
          enabled ? 'Email rent reminders enabled.' : 'Email rent reminders disabled.',
        );
        this.savingReminders.set(false);
      },
      error: (error) => {
        this.toast.danger(this.auth.extractErrorMessage(error, 'Unable to update reminders.'));
        this.savingReminders.set(false);
      },
    });
  }

  protected onWhatsappToggle(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.checked = false;
    this.whatsappNotice.set(true);
  }

  protected savePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    const values = this.passwordForm.getRawValue();
    if (values.password !== values.password_confirmation) {
      this.toast.danger('Password confirmation does not match.');
      return;
    }

    this.savingPassword.set(true);
    this.auth.updatePassword(values).subscribe({
      next: () => {
        this.passwordForm.reset();
        this.savingPassword.set(false);
        this.toast.success('Password updated. Please sign in again.');
        this.auth.endSession('/login');
      },
      error: (error) => {
        this.toast.danger(this.auth.extractErrorMessage(error, 'Unable to update password.'));
        this.savingPassword.set(false);
      },
    });
  }

  protected limitLabel(used: number, limit: number | null): string {
    return limit === null ? String(used) : `${used} of ${limit}`;
  }

  private applyAccount(account: AccountSnapshot): void {
    this.account.set(account);
    this.profileForm.patchValue({ name: account.user.name });
    this.paymentForm.patchValue({
      bank_name: account.payment?.bank_name ?? '',
      account_name: account.payment?.account_name ?? '',
      account_number: account.payment?.account_number ?? '',
      payment_note: account.payment?.payment_note ?? '',
    });
    this.remindersForm.patchValue({
      email_rent_reminders: account.reminders?.email_rent_reminders ?? true,
    });
    this.profileForm.markAsPristine();
    this.paymentForm.markAsPristine();
    this.remindersForm.markAsPristine();
  }
}
