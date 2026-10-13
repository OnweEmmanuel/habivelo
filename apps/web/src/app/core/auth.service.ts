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

interface LoginResponse {
  token: string;
  token_type: string;
  user: AuthUser;
}

interface RegisterResponse {
  message: string;
  email: string;
  verification_required: boolean;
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

  logout(): void {
    const token = this.tokenSignal();
    if (token) {
      this.http.post('/api/logout', {}).subscribe({ error: () => undefined });
    }
    this.clearSession();
    void this.router.navigateByUrl('/login');
  }

  resendVerification(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('/api/email/resend', { email });
  }

  refreshUser(): Observable<AuthUser | null> {
    if (!this.tokenSignal()) {
      return of(null);
    }

    return this.http.get<{ user: AuthUser }>('/api/user').pipe(
      tap((response) => {
        this.userSignal.set(response.user);
        sessionStorage.setItem(USER_KEY, JSON.stringify(response.user));
      }),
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
      tap((response) => {
        this.userSignal.set(response.user);
        sessionStorage.setItem(USER_KEY, JSON.stringify(response.user));
      }),
      map((response) => response.user),
    );
  }

  extractErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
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
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    this.tokenSignal.set(token);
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
