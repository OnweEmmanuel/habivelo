import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import { Icon } from '../shared/icons';

export interface AttentionRow {
  id?: string | number;
  title: string;
  subtitle: string;
  meta?: string;
  amount?: number;
  status?: string;
}

export interface StatusMixSlice {
  amount: number;
  count: number;
}

export interface DashboardStats {
  greeting_name: string;
  month_label: string;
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
  collected_count: number;
  expected_count: number;
  collection: {
    percent: number;
    expected: number;
    collected: number;
    expected_count: number;
    collected_count: number;
    status_mix: {
      paid: StatusMixSlice;
      outstanding: StatusMixSlice;
      overdue: StatusMixSlice;
    };
  };
  series: { month: string; expected: number; collected: number }[];
  show_history: boolean;
  upcoming: {
    tenant: string;
    property: string;
    amount: number;
    due_date?: string;
    status: 'upcoming' | 'due' | 'paid' | 'overdue';
  }[];
  attention: {
    overdue: AttentionRow[];
    expiring: AttentionRow[];
    repairs: AttentionRow[];
  };
  empty: boolean;
  setup: {
    has_properties: boolean;
    has_tenants: boolean;
    has_rent: boolean;
    has_active_tenancy: boolean;
  };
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

  readonly amountsInLabel = computed(() => this.currency.displayLabel());

  readonly hasAttention = computed(() => {
    const data = this.stats();
    if (!data) {
      return false;
    }
    return (
      data.attention.overdue.length +
        data.attention.expiring.length +
        data.attention.repairs.length >
      0
    );
  });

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

  protected collectedHint(data: DashboardStats): string {
    if (data.expected_count <= 0) {
      return 'No rent records due this month yet';
    }
    return `${data.collected_count} of ${data.expected_count} records paid`;
  }

  protected overdueHint(data: DashboardStats): string {
    if (data.overdue_count > 0) {
      return `${data.overdue_count} charge${data.overdue_count === 1 ? '' : 's'} past due`;
    }
    return 'Nothing overdue';
  }

  protected mixPercent(amount: number, expected: number): number {
    if (expected <= 0 || amount <= 0) {
      return 0;
    }
    return Math.round((amount / expected) * 1000) / 10;
  }

  protected collectionHint(data: DashboardStats): string {
    const { collection } = data;
    if (collection.expected_count <= 0) {
      return 'No rent due this month yet';
    }
    return `${this.money(collection.collected)} of ${this.money(collection.expected)} · ${collection.collected_count} of ${collection.expected_count} paid`;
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
