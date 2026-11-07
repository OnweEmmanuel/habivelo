import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, tap } from 'rxjs';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  email_verified_at: string | null;
  preferred_currency: string;
  plan?: string;
}

export interface AccountPaymentDetails {
  bank_name: string | null;
  account_name: string | null;
  account_number: string | null;
  payment_note: string | null;
}

export interface AccountReminders {
  email_rent_reminders: boolean;
  whatsapp_rent_reminders_available: boolean;
  /** Whether the plan includes WhatsApp (Pro and Portfolio), even before it's switched on. */
  whatsapp_included?: boolean;
}

export interface AccountSnapshot {
  user: AuthUser;
  role: string;
  role_label: string;
  stats: {
    property_count: number;
    tenant_count: number;
    active_tenancy_count: number;
  };
  plan: {
    key: string;
    label: string;
    is_pro: boolean;
    limits: {
      properties: number | null;
      tenants: number | null;
      tenancies: number | null;
    };
    usage: {
      properties: number;
      tenants: number;
      tenancies: number;
    };
  };
  payment: AccountPaymentDetails;
  reminders: AccountReminders;
}

interface LoginResponse {
  token: string;
  token_type: string;
  user: AuthUser;
}

interface RegisterResponse {
  message: string;
  email: string;
  verification_required: boolean;
  /** False when the account was created but the verification email couldn't be sent. */
  verification_email_sent?: boolean;
}

export interface PasswordCodeResponse {
  message: string;
  expires_in_minutes: number;
  resend_after_seconds: number;
}

const TOKEN_KEY = 'habivelo_token';
const USER_KEY = 'habivelo_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly userSignal = signal<AuthUser | null>(this.readStoredUser());
  private readonly tokenSignal = signal<string | null>(this.readStoredToken());

  readonly user = this.userSignal.asReadonly();
  readonly token = this.tokenSignal.asReadonly();
  readonly isAuthenticated = computed(() => !!this.tokenSignal() && !!this.userSignal());

  register(payload: {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
  }): Observable<RegisterResponse> {
    return this.http.post<RegisterResponse>('/api/register', payload);
  }

  login(email: string, password: string): Observable<AuthUser> {
    return this.http.post<LoginResponse>('/api/login', { email, password }).pipe(
      tap((response) => this.persistSession(response.token, response.user)),
      map((response) => response.user),
    );
  }

  logout(redirectTo = '/'): void {
    const token = this.tokenSignal();
    if (token) {
      this.http.post('/api/logout', {}).subscribe({ error: () => undefined });
    }
    this.endSession(redirectTo);
  }

  /** Clear local session without calling the logout API (e.g. after server-side token revoke). */
  endSession(redirectTo = '/'): void {
    this.clearSession();
    void this.router.navigateByUrl(redirectTo);
  }

  resendVerification(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('/api/email/resend', { email });
  }

  /** Forgot password, step 1: email a 6-digit code (same answer whether or not the account exists). */
  requestPasswordResetCode(email: string): Observable<PasswordCodeResponse> {
    return this.http.post<PasswordCodeResponse>('/api/password/code', { email });
  }

  /** Step 2: check the code before showing the new password fields. */
  verifyPasswordResetCode(email: string, code: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('/api/password/verify', { email, code });
  }

  /** Step 3: set the new password. Ends every other session for the account. */
  resetPassword(payload: {
    email: string;
    code: string;
    password: string;
    password_confirmation: string;
  }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('/api/password/reset', payload);
  }

  refreshUser(): Observable<AuthUser | null> {
    if (!this.tokenSignal()) {
      return of(null);
    }

    return this.http.get<{ user: AuthUser }>('/api/user').pipe(
      tap((response) => this.persistUser(response.user)),
      map((response) => response.user),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          this.clearSession();
        }
        return of(null);
      }),
    );
  }

  updatePreferredCurrency(currency: string): Observable<AuthUser> {
    return this.http.patch<{ user: AuthUser }>('/api/user/currency', { currency }).pipe(
      tap((response) => this.persistUser(response.user)),
      map((response) => response.user),
    );
  }

  getAccount(): Observable<AccountSnapshot> {
    return this.http
      .get<AccountSnapshot>('/api/account')
      .pipe(tap((response) => this.persistUser(response.user)));
  }

  updateProfile(name: string): Observable<AccountSnapshot> {
    return this.http
      .patch<AccountSnapshot & { message: string }>('/api/account', { name })
      .pipe(tap((response) => this.persistUser(response.user)));
  }

  updatePayment(payload: AccountPaymentDetails): Observable<AccountSnapshot> {
    return this.http
      .patch<AccountSnapshot & { message: string }>('/api/account/payment', payload)
      .pipe(tap((response) => this.persistUser(response.user)));
  }

  updateReminders(payload: { email_rent_reminders: boolean }): Observable<AccountSnapshot> {
    return this.http
      .patch<AccountSnapshot & { message: string }>('/api/account/reminders', payload)
      .pipe(tap((response) => this.persistUser(response.user)));
  }

  updatePassword(payload: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }): Observable<{ message: string }> {
    return this.http.patch<{ message: string }>('/api/account/password', payload);
  }

  extractErrorMessage(
    error: unknown,
    fallback = 'Something went wrong. Please try again.',
  ): string {
    if (!(error instanceof HttpErrorResponse)) {
      return fallback;
    }

    if (typeof error.error?.message === 'string' && error.error.message) {
      return error.error.message;
    }

    const errors = error.error?.errors;
    if (errors && typeof errors === 'object') {
      const first = Object.values(errors as Record<string, string[]>)[0];
      if (Array.isArray(first) && typeof first[0] === 'string') {
        return first[0];
      }
    }

    return fallback;
  }

  private persistSession(token: string, user: AuthUser): void {
    sessionStorage.setItem(TOKEN_KEY, token);
    this.tokenSignal.set(token);
    this.persistUser(user);
  }

  private persistUser(user: AuthUser): void {
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    this.userSignal.set(user);
  }

  private clearSession(): void {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    this.tokenSignal.set(null);
    this.userSignal.set(null);
  }

  private readStoredToken(): string | null {
    return sessionStorage.getItem(TOKEN_KEY);
  }

  private readStoredUser(): AuthUser | null {
    const raw = sessionStorage.getItem(USER_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }
}

export function authErrorIsVerificationRequired(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse &&
    error.status === 403 &&
    error.error?.email_verification_required === true
  );
}
