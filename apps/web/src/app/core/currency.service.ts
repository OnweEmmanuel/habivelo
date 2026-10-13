import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, of, tap } from 'rxjs';

import { AuthService } from './auth.service';

export interface CurrencyMeta {
  code: string;
  symbol: string;
  name: string;
}

export interface ExchangeRatesResponse {
  base: string;
  rates: Record<string, number>;
  updated_at: string | null;
  source: string;
  currencies: CurrencyMeta[];
}

const DISPLAY_KEY = 'habivelo_display_currency';

@Injectable({ providedIn: 'root' })
export class CurrencyService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private readonly ratesSignal = signal<Record<string, number>>({ NGN: 1 });
  private readonly currenciesSignal = signal<CurrencyMeta[]>([
    { code: 'NGN', symbol: '₦', name: 'Nigerian Naira' },
  ]);
  private readonly displayCurrencySignal = signal(this.initialDisplayCurrency());
  private readonly loadedSignal = signal(false);

  readonly rates = this.ratesSignal.asReadonly();
  readonly currencies = this.currenciesSignal.asReadonly();
  readonly displayCurrency = this.displayCurrencySignal.asReadonly();
  readonly loaded = this.loadedSignal.asReadonly();
  readonly symbol = computed(() => {
    const code = this.displayCurrencySignal();
    return this.currenciesSignal().find((c) => c.code === code)?.symbol ?? code;
  });

  readonly displayLabel = computed(() => {
    const code = this.displayCurrencySignal();
    const meta = this.currenciesSignal().find((c) => c.code === code);
    if (!meta) {
      return code;
    }
    return `${meta.symbol} ${meta.code}`;
  });

  loadRates(): Observable<ExchangeRatesResponse | null> {
    return this.http.get<ExchangeRatesResponse>('/api/currency/rates').pipe(
      tap((response) => {
        this.ratesSignal.set(response.rates);
        this.currenciesSignal.set(response.currencies);
        this.loadedSignal.set(true);

        const preferred = this.auth.user()?.preferred_currency;
        if (preferred && response.rates[preferred] != null) {
          this.displayCurrencySignal.set(preferred);
        }
      }),
      catchError(() => {
        this.loadedSignal.set(true);
        return of(null);
      }),
    );
  }

  setDisplayCurrency(code: string, persist = true): void {
    if (!this.ratesSignal()[code] && code !== 'NGN') {
      return;
    }

    this.displayCurrencySignal.set(code);
    localStorage.setItem(DISPLAY_KEY, code);

    if (persist && this.auth.isAuthenticated()) {
      this.auth.updatePreferredCurrency(code).subscribe({ error: () => undefined });
    }
  }

  /** Convert an amount stored in NGN into the active display currency. */
  convertFromNgn(amountNgn: number, target = this.displayCurrencySignal()): number {
    const rate = this.ratesSignal()[target] ?? 1;
    return amountNgn * rate;
  }

  formatFromNgn(amountNgn: number, target = this.displayCurrencySignal()): string {
    const value = this.convertFromNgn(amountNgn, target);
    try {
      return new Intl.NumberFormat('en-NG', {
        style: 'currency',
        currency: target,
        maximumFractionDigits: target === 'NGN' ? 0 : 2,
      }).format(value);
    } catch {
      const symbol = this.currenciesSignal().find((c) => c.code === target)?.symbol ?? target;
      return `${symbol}${Math.round(value).toLocaleString('en-NG')}`;
    }
  }

  private initialDisplayCurrency(): string {
    const stored = localStorage.getItem(DISPLAY_KEY);
    if (stored) {
      return stored;
    }
    return this.auth.user()?.preferred_currency || 'NGN';
  }
}
