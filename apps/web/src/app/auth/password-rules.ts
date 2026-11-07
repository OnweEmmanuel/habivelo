import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Password rules shared by sign up and password reset. They match the API's Password rule. */
export interface PasswordRule {
  readonly label: string;
  readonly met: boolean;
}

export function passwordRules(value: string): PasswordRule[] {
  return [
    { label: '8+ characters', met: value.length >= 8 },
    { label: 'Upper case letter', met: /[A-Z]/.test(value) },
    { label: 'Lower case letter', met: /[a-z]/.test(value) },
    { label: 'A number', met: /\d/.test(value) },
  ];
}

export function securePassword(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');
  if (!value) {
    return null;
  }
  return passwordRules(value).every((rule) => rule.met) ? null : { insecure: true };
}

/** Group validator: `password` and `confirmPassword` must match. */
export function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  if (!password || !confirmPassword) {
    return null;
  }
  return password === confirmPassword ? null : { mismatch: true };
}
