import { Component, HostListener, OnInit, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import { RentChargeRecord, RentScheduleResponse, RentService } from '../core/rent.service';
import { ConfirmService } from '../shared/confirm.service';
import { Icon } from '../shared/icons';
import { ToastService } from '../shared/toast.service';

type PanelMode = 'closed' | 'schedule';

@Component({
  selector: 'app-rent',
  imports: [RouterLink, Icon],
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

  ngOnInit(): void {
    this.title.setTitle('Rent | Habivelo');
    this.reload();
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
      body: `Mark ${this.money(charge.amount)} due ${charge.due_date} as paid?`,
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
      body: `Move ${this.money(charge.amount)} due ${charge.due_date} back to unpaid?`,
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
    return status.replace(/_/g, ' ');
  }

  paidAtLabel(value: string | null): string {
    return value ? value.slice(0, 10) : '—';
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
