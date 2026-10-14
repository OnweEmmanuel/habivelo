import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';

import { AccountSnapshot, AuthService } from '../core/auth.service';
import { Icon } from '../shared/icons';
import { ToastService } from '../shared/toast.service';

@Component({
  selector: 'app-account',
  imports: [ReactiveFormsModule, Icon],
  templateUrl: './account.html',
  styleUrl: './account.scss',
})
export class Account implements OnInit {
  private readonly title = inject(Title);
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly account = signal<AccountSnapshot | null>(null);
  readonly savingProfile = signal(false);
  readonly savingPayment = signal(false);
  readonly savingReminders = signal(false);
  readonly savingPassword = signal(false);
  readonly whatsappNotice = signal(false);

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
    password: ['', [Validators.required, Validators.minLength(8)]],
    password_confirmation: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.title.setTitle('Account | Habivelo');
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.auth.getAccount().subscribe({
      next: (account) => {
        this.applyAccount(account);
        this.loading.set(false);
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
          this.toast.danger(this.auth.extractErrorMessage(error, 'Unable to update payment details.'));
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
        this.toast.success(enabled ? 'Email rent reminders enabled.' : 'Email rent reminders disabled.');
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

  protected upgradeSoon(): void {
    this.toast.info('Pro upgrades are coming soon. We’ll notify you when billing opens.');
  }

  protected limitLabel(limit: number | null): string {
    return limit === null ? 'Unlimited' : String(limit);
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
  }
}
