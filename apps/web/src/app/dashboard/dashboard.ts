import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import {
  faArrowRight,
  faArrowDown,
  faArrowUp,
  faArrowTrendUp,
  faBuilding,
  faCalendarDay,
  faCheck,
  faCircleCheck,
  faClock,
  faFileSignature,
  faHandHoldingDollar,
  faRotateRight,
  faScrewdriverWrench,
  faTriangleExclamation,
  faUserGroup,
  faWallet,
} from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../shared/fa-icon';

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
  imports: [RouterLink, FaIcon],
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

  protected readonly icons = {
    arrow: faArrowRight,
    up: faArrowUp,
    down: faArrowDown,
    trend: faArrowTrendUp,
    property: faBuilding,
    calendar: faCalendarDay,
    check: faCheck,
    done: faCircleCheck,
    clock: faClock,
    lease: faFileSignature,
    collected: faHandHoldingDollar,
    retry: faRotateRight,
    repair: faScrewdriverWrench,
    alert: faTriangleExclamation,
    tenants: faUserGroup,
    wallet: faWallet,
  };

  /** Getting-started checklist shown until the first tenancy is running. */
  readonly setupSteps = computed(() => {
    const data = this.stats();
    if (!data) {
      return [];
    }
    return [
      {
        label: 'Add your first property',
        hint: 'Name it and add the address.',
        done: data.setup.has_properties,
        path: '/app/properties',
        icon: faBuilding,
      },
      {
        label: 'Add a tenant',
        hint: 'Their name and contact details.',
        done: data.setup.has_tenants,
        path: '/app/tenants',
        icon: faUserGroup,
      },
      {
        label: 'Start a tenancy',
        hint: 'Link tenant and property with rent and dates.',
        done: data.setup.has_active_tenancy,
        path: '/app/properties',
        icon: faFileSignature,
      },
    ];
  });

  readonly setupDone = computed(() => this.setupSteps().filter((step) => step.done).length);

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

  /** Monthly history with a collection rate per month; the last month is the current one. */
  readonly history = computed(() => {
    const series = this.stats()?.series ?? [];
    return series.map((row, i) => ({
      ...row,
      label: this.monthLabel(row.month),
      rate: row.expected > 0 ? Math.round((row.collected / row.expected) * 100) : 0,
      current: i === series.length - 1,
    }));
  });

  /** Headline performance figures that the cards above don't already show. */
  readonly performance = computed(() => {
    const data = this.stats();
    const rows = this.history();
    if (!data) {
      return null;
    }
    const thisRate = data.collection.percent;
    const previous = rows.length > 1 ? rows[rows.length - 2] : null;
    const withRent = rows.filter((r) => r.expected > 0);
    const expectedTotal = withRent.reduce((sum, r) => sum + r.expected, 0);
    const collectedTotal = withRent.reduce((sum, r) => sum + r.collected, 0);
    const arrears = rows
      .slice(0, -1)
      .reduce((sum, r) => sum + Math.max(0, r.expected - r.collected), 0);
    return {
      thisRate,
      delta: previous && previous.expected > 0 ? thisRate - previous.rate : null,
      previousLabel: previous?.label ?? '',
      averageRate: expectedTotal > 0 ? Math.round((collectedTotal / expectedTotal) * 100) : 0,
      collectedTotal,
      arrears,
      since: rows[0]?.label ?? '',
    };
  });

  /** Rounded top of the chart's scale, plus evenly spaced gridline values. */
  readonly chartScale = computed(() => {
    const max = Math.max(0, ...this.history().flatMap((r) => [r.expected, r.collected]));
    if (max <= 0) {
      return { max: 1, ticks: [0] };
    }
    const magnitude = 10 ** Math.floor(Math.log10(max));
    const step =
      [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s * 4 >= max) ??
      magnitude * 10;
    const top = step * 4;
    return { max: top, ticks: [top, step * 3, step * 2, step, 0] };
  });

  ngOnInit(): void {
    this.title.setTitle('Dashboard | Habivelo');
    this.load();
  }

  protected firstName(data: DashboardStats): string {
    return data.greeting_name.trim().split(/\s+/)[0] || data.greeting_name;
  }

  /** "2026-10-28" becomes "28 Oct" (with the year only when it isn't this year). */
  protected shortDate(iso: string): string {
    const date = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
      return iso;
    }
    const sameYear = date.getFullYear() === new Date().getFullYear();
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      ...(sameYear ? {} : { year: 'numeric' }),
    });
  }

  /** Rewrites any ISO dates inside API-provided text, e.g. "Admiralty Court · due 2026-10-28". */
  protected withShortDates(text: string): string {
    return text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (iso) => this.shortDate(iso));
  }

  protected statusLabel(status: string): string {
    return { upcoming: 'Upcoming', due: 'Due', paid: 'Paid', overdue: 'Overdue' }[status] ?? status;
  }

  protected retry(): void {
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

  protected monthLabel(month: string): string {
    return new Date(`${month}-02`).toLocaleDateString('en-NG', { month: 'short' });
  }

  protected money(amountNgn: number): string {
    return this.currency.formatFromNgn(amountNgn);
  }

  protected readonly Math = Math;

  protected compact(amountNgn: number): string {
    return this.currency.formatCompactFromNgn(amountNgn);
  }

  protected heightOf(value: number): number {
    return Math.min(100, (value / this.chartScale().max) * 100);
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
