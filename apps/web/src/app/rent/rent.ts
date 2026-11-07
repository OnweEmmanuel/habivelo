import { Component, HostListener, OnInit, computed, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AccountPaymentDetails, AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import {
  RentChargeRecord,
  RentDisplayStatus,
  RentScheduleResponse,
  RentService,
} from '../core/rent.service';
import { ConfirmService } from '../shared/confirm.service';
import {
  faArrowRotateLeft,
  faBuilding,
  faCheck,
  faChevronLeft,
  faChevronRight,
  faClock,
  faCommentDots,
  faHandHoldingDollar,
  faListUl,
  faMagnifyingGlass,
  faTriangleExclamation,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../shared/fa-icon';
import { createTableState } from '../shared/table-state';
import { Tooltip } from '../shared/tooltip';
import { ToastService } from '../shared/toast.service';

type PanelMode = 'closed' | 'schedule';
type StatusFilter = 'all' | RentDisplayStatus;

/** Most urgent first. */
const STATUS_ORDER: Record<RentDisplayStatus, number> = {
  overdue: 0,
  due: 1,
  upcoming: 2,
  paid: 3,
};

@Component({
  selector: 'app-rent',
  imports: [RouterLink, FaIcon, Tooltip],
  templateUrl: './rent.html',
  styleUrl: './rent.scss',
})
export class Rent implements OnInit {
  private readonly title = inject(Title);
  private readonly rent = inject(RentService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly currency = inject(CurrencyService);

  readonly loading = signal(true);
  readonly charges = signal<RentChargeRecord[]>([]);
  readonly panel = signal<PanelMode>('closed');
  readonly scheduleLoading = signal(false);
  readonly schedule = signal<RentScheduleResponse | null>(null);
  readonly savingId = signal<number | null>(null);
  readonly filter = signal<StatusFilter>('all');

  protected readonly icons = {
    undo: faArrowRotateLeft,
    property: faBuilding,
    check: faCheck,
    clock: faClock,
    message: faCommentDots,
    rent: faHandHoldingDollar,
    schedule: faListUl,
    warn: faTriangleExclamation,
    close: faXmark,
    prev: faChevronLeft,
    next: faChevronRight,
    search: faMagnifyingGlass,
  };

  readonly filters: { id: StatusFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'overdue', label: 'Overdue' },
    { id: 'due', label: 'Due' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'paid', label: 'Paid' },
  ];

  readonly sorted = computed(() =>
    [...this.charges()].sort(
      (a, b) =>
        STATUS_ORDER[a.display_status] - STATUS_ORDER[b.display_status] ||
        a.due_date.localeCompare(b.due_date),
    ),
  );

  readonly visible = computed(() => {
    const filter = this.filter();
    return filter === 'all'
      ? this.sorted()
      : this.sorted().filter((c) => c.display_status === filter);
  });

  readonly table = createTableState(
    this.visible,
    (c) => `${c.tenancy?.tenant?.name ?? ''} ${c.tenancy?.property?.name ?? ''}`,
  );

  readonly totals = computed(() => {
    const charges = this.charges();
    const sum = (list: RentChargeRecord[]) =>
      list.reduce((total, c) => total + Number(c.amount || 0), 0);
    const paid = charges.filter((c) => c.status === 'paid');
    const expected = sum(charges);
    const collected = sum(paid);
    return {
      expected,
      collected,
      outstanding: expected - collected,
      percent: expected ? Math.round((collected / expected) * 100) : 0,
    };
  });

  constructor() {
    effect((onCleanup) => {
      document.body.style.overflow = this.panel() === 'closed' ? '' : 'hidden';
      onCleanup(() => document.body.style.removeProperty('overflow'));
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirm.isOpen()) {
      return;
    }
    if (this.panel() !== 'closed') {
      this.closePanel();
    }
  }

  /** Landlord's bank details, for the copy-ready reminder message. */
  private readonly payment = signal<AccountPaymentDetails | null>(null);

  ngOnInit(): void {
    this.title.setTitle('Rent | Habivelo');
    this.reload();
    this.auth.getAccount().subscribe({
      next: (account) => this.payment.set(account.payment),
      error: () => undefined,
    });
  }

  /**
   * A reminder the landlord can paste into WhatsApp or SMS themselves. Free on every plan;
   * automatic WhatsApp sending is the paid version of this.
   */
  reminderText(charge: RentChargeRecord): string {
    const tenant = charge.tenancy?.tenant;
    const firstName = tenant?.name?.trim().split(/\s+/)[0] || 'there';
    const property = charge.tenancy?.property?.name;
    const where = property ? ` for ${property}` : '';
    const due =
      charge.display_status === 'overdue'
        ? `was due on ${this.shortDate(charge.due_date)} and is still outstanding`
        : `is due on ${this.shortDate(charge.due_date)}`;

    const lines = [
      `Hi ${firstName}, a friendly reminder that your rent of ${this.money(charge.amount)}${where} ${due}.`,
    ];

    const bank = this.payment();
    const reference = tenant?.payment_reference;
    if (bank?.bank_name && bank.account_number) {
      const name = bank.account_name ? ` (${bank.account_name})` : '';
      lines.push(`Please pay to ${bank.bank_name}, ${bank.account_number}${name}.`);
    }
    if (reference) {
      lines.push(`Use ${reference} as your payment reference so I can match it to you.`);
    }
    if (bank?.payment_note) {
      lines.push(bank.payment_note);
    }
    if (tenant?.request_url) {
      lines.push(`If anything needs fixing, report it here: ${tenant.request_url}`);
    }
    lines.push('Thank you.');
    return lines.join(' ');
  }

  async copyReminder(charge: RentChargeRecord): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.reminderText(charge));
      const name = charge.tenancy?.tenant?.name ?? 'the tenant';
      this.toast.success(`Reminder for ${name} copied. Paste it into WhatsApp or a text.`);
    } catch {
      this.toast.danger('Unable to copy from this browser.');
    }
  }

  reload(): void {
    this.loading.set(true);
    this.rent.listCurrent().subscribe({
      next: (charges) => {
        this.charges.set(charges);
        this.loading.set(false);
      },
      error: (err) => {
        this.toast.danger(this.auth.extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  openSchedule(charge: RentChargeRecord): void {
    this.panel.set('schedule');
    this.scheduleLoading.set(true);
    this.schedule.set(null);

    this.rent.schedule(charge.tenancy_id).subscribe({
      next: (response) => {
        this.schedule.set(response);
        this.scheduleLoading.set(false);
      },
      error: (err) => {
        this.scheduleLoading.set(false);
        this.toast.danger(this.auth.extractErrorMessage(err));
        this.closePanel();
      },
    });
  }

  closePanel(): void {
    this.panel.set('closed');
    this.schedule.set(null);
    this.scheduleLoading.set(false);
  }

  async markPaid(charge: RentChargeRecord, fromSchedule = false): Promise<void> {
    const ok = await this.confirm.open({
      title: 'Mark rent paid',
      body: `Mark ${this.money(charge.amount)} due ${this.shortDate(charge.due_date)} as paid?`,
      confirmLabel: 'Mark paid',
      tone: 'default',
    });
    if (!ok) {
      return;
    }

    this.savingId.set(charge.id);
    this.rent.markPaid(charge.id).subscribe({
      next: () => {
        this.savingId.set(null);
        this.toast.success('Rent marked as paid.');
        this.reload();
        if (fromSchedule && this.schedule()) {
          this.refreshSchedule(this.schedule()!.tenancy.id);
        }
      },
      error: (err) => {
        this.savingId.set(null);
        this.toast.danger(this.auth.extractErrorMessage(err));
      },
    });
  }

  async markUnpaid(charge: RentChargeRecord): Promise<void> {
    const ok = await this.confirm.open({
      title: 'Mark rent unpaid',
      body: `Move ${this.money(charge.amount)} due ${this.shortDate(charge.due_date)} back to unpaid?`,
      confirmLabel: 'Mark unpaid',
      tone: 'danger',
    });
    if (!ok) {
      return;
    }

    this.savingId.set(charge.id);
    this.rent.markUnpaid(charge.id).subscribe({
      next: () => {
        this.savingId.set(null);
        this.toast.success('Rent marked as unpaid.');
        this.reload();
        if (this.schedule()) {
          this.refreshSchedule(this.schedule()!.tenancy.id);
        }
      },
      error: (err) => {
        this.savingId.set(null);
        this.toast.danger(this.auth.extractErrorMessage(err));
      },
    });
  }

  money(amountNgn: number): string {
    return this.currency.formatFromNgn(amountNgn);
  }

  statusLabel(status: string): string {
    const label = status.replace(/_/g, ' ');
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  paidAtLabel(value: string | null): string {
    return value ? this.shortDate(value.slice(0, 10)) : '—';
  }

  count(filter: StatusFilter): number {
    return filter === 'all'
      ? this.charges().length
      : this.charges().filter((c) => c.display_status === filter).length;
  }

  /** Brand chip tone for a rent status. */
  chipTone(status: RentDisplayStatus): string {
    return status === 'overdue' ? 'late' : status === 'upcoming' ? 'idle' : status;
  }

  initials(name: string | null | undefined): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    return (
      (parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
    ).toUpperCase();
  }

  private toDate(iso: string): Date {
    return new Date(`${iso.slice(0, 10)}T00:00:00`);
  }

  shortDate(iso: string | null | undefined): string {
    if (!iso) {
      return '—';
    }
    const date = this.toDate(iso);
    return Number.isNaN(date.getTime())
      ? iso
      : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  day(iso: string): string {
    const date = this.toDate(iso);
    return Number.isNaN(date.getTime()) ? '' : String(date.getDate());
  }

  month(iso: string): string {
    const date = this.toDate(iso);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { month: 'short' });
  }

  monthYear(iso: string): string {
    const date = this.toDate(iso);
    return Number.isNaN(date.getTime())
      ? iso
      : date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  }

  /** Plain-language timing, e.g. "Due in 3 days" or "5 days late". */
  timing(charge: RentChargeRecord): string {
    if (charge.status === 'paid') {
      return charge.paid_at ? `Paid ${this.shortDate(charge.paid_at)}` : 'Paid';
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Math.round(
      (this.toDate(charge.due_date).getTime() - today.getTime()) / 86_400_000,
    );
    if (Number.isNaN(days)) {
      return '';
    }
    if (days === 0) {
      return 'Due today';
    }
    if (days > 30) {
      return `Due ${this.shortDate(charge.due_date)}`;
    }
    if (days > 0) {
      return `Due in ${days} day${days === 1 ? '' : 's'}`;
    }
    return `${-days} day${days === -1 ? '' : 's'} late`;
  }

  schedulePercent(data: RentScheduleResponse): number {
    const { paid, total } = data.summary;
    return total ? Math.round((paid / total) * 100) : 0;
  }

  private refreshSchedule(tenancyId: number): void {
    this.scheduleLoading.set(true);
    this.rent.schedule(tenancyId).subscribe({
      next: (response) => {
        this.schedule.set(response);
        this.scheduleLoading.set(false);
      },
      error: (err) => {
        this.scheduleLoading.set(false);
        this.toast.danger(this.auth.extractErrorMessage(err));
      },
    });
  }
}
