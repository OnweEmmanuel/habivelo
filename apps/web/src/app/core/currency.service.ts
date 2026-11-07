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
    return this.symbolFor(code);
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
    const digits = target === 'NGN' ? 0 : 2;
    const rounded = Math.round(Math.abs(value) * 10 ** digits) / 10 ** digits;
    // Whole amounts stay clean ("R900"); anything with cents shows both digits ("R27,345.50").
    const number = new Intl.NumberFormat('en-NG', {
      minimumFractionDigits: Number.isInteger(rounded) ? 0 : digits,
      maximumFractionDigits: digits,
    }).format(rounded);
    return `${value < 0 ? '-' : ''}${this.symbolPrefix(target)}${number}`;
  }

  /** Short form for chart axes and tight spaces, e.g. "₦1.4M" or "R82K". */
  formatCompactFromNgn(amountNgn: number, target = this.displayCurrencySignal()): string {
    const value = this.convertFromNgn(amountNgn, target);
    const number = new Intl.NumberFormat('en', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(Math.abs(value));
    return `${value < 0 ? '-' : ''}${this.symbolPrefix(target)}${number}`;
  }

  /**
   * The currency's own sign (₦, R, $, د.إ) rather than its code, ready to sit before a number.
   * Signs that end in a letter get a narrow space so "Kč 900" stays readable;
   * right-to-left signs are isolated so they don't flip the number's direction.
   */
  symbolPrefix(code = this.displayCurrencySignal()): string {
    const symbol = this.symbolFor(code);
    const rtl = /[\u0590-\u08FF]/.test(symbol);
    const display = rtl ? `\u2068${symbol}\u2069` : symbol;
    const needsGap = rtl || (symbol.length > 1 && /\p{L}$/u.test(symbol));
    return needsGap ? `${display}\u202F` : display;
  }

  symbolFor(code: string): string {
    const known = this.currenciesSignal().find((c) => c.code === code)?.symbol;
    if (known) {
      return known;
    }
    try {
      const part = new Intl.NumberFormat('en', {
        style: 'currency',
        currency: code,
        currencyDisplay: 'narrowSymbol',
      })
        .formatToParts(0)
        .find((p) => p.type === 'currency');
      return part?.value ?? code;
    } catch {
      return code;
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
