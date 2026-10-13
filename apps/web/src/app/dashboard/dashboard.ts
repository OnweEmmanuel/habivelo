import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import { Icon } from '../shared/icons';

export interface DashboardStats {
  greeting_name: string;
  currency: string;
  base_currency: string;
  property_count: number;
  tenant_count: number;
  open_repairs: number;
  expected: number;
  collected: number;
  outstanding: number;
  overdue: number;
  overdue_count: number;
  series: { month: string; expected: number; collected: number }[];
  upcoming: {
    tenant: string;
    property: string;
    amount: number;
    status: 'due' | 'paid' | 'overdue';
  }[];
  empty: boolean;
  empty_cta: {
    title: string;
    body: string;
    action_label: string;
    action_path: string;
  };
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Icon],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly title = inject(Title);
  private readonly auth = inject(AuthService);
  protected readonly currency = inject(CurrencyService);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly stats = signal<DashboardStats | null>(null);

  ngOnInit(): void {
    this.title.setTitle('Dashboard | Habivelo');
    this.load();
  }

  protected greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) {
      return 'Good morning';
    }
    if (hour < 17) {
      return 'Good afternoon';
    }
    return 'Good evening';
  }

  protected barHeight(value: number, max: number): number {
    if (max <= 0) {
      return 4;
    }
    return Math.max(4, Math.round((value / max) * 100));
  }

  protected seriesMax(stats: DashboardStats): number {
    return Math.max(1, ...stats.series.flatMap((row) => [row.expected, row.collected]));
  }

  protected monthLabel(month: string): string {
    return new Date(`${month}-02`).toLocaleDateString('en-NG', { month: 'short' });
  }

  protected money(amountNgn: number): string {
    return this.currency.formatFromNgn(amountNgn);
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.http.get<DashboardStats>('/api/dashboard').subscribe({
      next: (stats) => {
        this.stats.set(stats);
        this.loading.set(false);
      },
      error: (error) => {
        this.error.set(this.auth.extractErrorMessage(error, 'Unable to load dashboard.'));
        this.loading.set(false);
      },
    });
  }
}
