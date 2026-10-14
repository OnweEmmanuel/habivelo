import { HttpErrorResponse } from '@angular/common/http';
import { Component, HostListener, OnInit, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import {
  ActiveTenancySummary,
  PlanLimitsInfo,
  PortfolioService,
  PropertyRecord,
  TenancyRecord,
  TenantRecord,
} from '../core/portfolio.service';
import { ConfirmService } from '../shared/confirm.service';
import { Icon } from '../shared/icons';
import { ToastService } from '../shared/toast.service';

type PanelMode = 'closed' | 'create' | 'edit' | 'tenancy' | 'edit-tenancy' | 'renew' | 'agreements';

type TermMonths = 1 | 6 | 12;

@Component({
  selector: 'app-properties',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  templateUrl: './properties.html',
  styleUrl: './properties.scss',
})
export class Properties implements OnInit {
  private readonly title = inject(Title);
  private readonly fb = inject(FormBuilder);
  private readonly portfolio = inject(PortfolioService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly currency = inject(CurrencyService);

  readonly loading = signal(true);
  readonly properties = signal<PropertyRecord[]>([]);
  readonly tenants = signal<TenantRecord[]>([]);
  readonly limits = signal<PlanLimitsInfo | null>(null);
  readonly panel = signal<PanelMode>('closed');
  readonly selected = signal<PropertyRecord | null>(null);
  readonly selectedTenancy = signal<ActiveTenancySummary | null>(null);
  readonly agreementsProperty = signal<PropertyRecord | null>(null);
  readonly agreementsLoading = signal(false);
  readonly saving = signal(false);

  /** Term shown when the edit panel opened; used to avoid rewriting end_date on unrelated saves. */
  private originalTermMonths: TermMonths | null = null;

  readonly propertyForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    address: [''],
  });

  readonly termOptions: { months: TermMonths; label: string; hint: string }[] = [
    { months: 12, label: '12 months', hint: 'Standard fixed term' },
    { months: 6, label: '6 months', hint: 'Shorter fixed term' },
    { months: 1, label: 'Month to month', hint: 'Renews one month at a time' },
  ];

  readonly tenancyForm = this.fb.nonNullable.group({
    tenant_id: ['', Validators.required],
    rent_amount: ['', [Validators.required, Validators.min(0)]],
    rent_due_day: [5, [Validators.required, Validators.min(1), Validators.max(28)]],
    start_date: ['', Validators.required],
    duration_months: [12 as TermMonths, Validators.required],
  });

  readonly renewForm = this.fb.nonNullable.group({
    duration_months: [12 as TermMonths, Validators.required],
    rent_amount: [''],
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

  ngOnInit(): void {
    this.title.setTitle('Properties | Habivelo');
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.portfolio.listProperties().subscribe({
      next: (response) => {
        this.properties.set(response.properties);
        this.limits.set(response.limits);
        this.loading.set(false);
      },
      error: (err) => {
        this.notifyError(err);
        this.loading.set(false);
      },
    });

    this.portfolio.listTenants().subscribe({
      next: (response) => this.tenants.set(response.tenants),
      error: () => undefined,
    });
  }

  openCreate(): void {
    this.selected.set(null);
    this.selectedTenancy.set(null);
    this.propertyForm.reset({ name: '', address: '' });
    this.panel.set('create');
  }

  openEdit(property: PropertyRecord): void {
    this.selected.set(property);
    this.selectedTenancy.set(null);
    this.propertyForm.setValue({
      name: property.name,
      address: property.address ?? '',
    });
    this.panel.set('edit');
  }

  openTenancy(property: PropertyRecord): void {
    this.selected.set(property);
    this.selectedTenancy.set(null);
    this.originalTermMonths = null;
    const today = this.todayIso();
    this.tenancyForm.reset({
      tenant_id: '',
      rent_amount: '',
      rent_due_day: 5,
      start_date: today,
      duration_months: 12,
    });
    this.panel.set('tenancy');
  }

  openEditTenancy(property: PropertyRecord, tenancy: ActiveTenancySummary | TenancyRecord): void {
    if (tenancy.status !== 'active') {
      return;
    }

    this.selected.set(property);
    this.selectedTenancy.set({
      id: tenancy.id,
      rent_amount: tenancy.rent_amount,
      rent_due_day: tenancy.rent_due_day,
      start_date: tenancy.start_date,
      end_date: tenancy.end_date,
      status: tenancy.status,
      tenant:
        'tenant' in tenancy && tenancy.tenant
          ? {
              id: tenancy.tenant.id,
              name: tenancy.tenant.name,
              email: tenancy.tenant.email,
            }
          : null,
    });

    this.originalTermMonths = this.inferTermMonths(tenancy.start_date, tenancy.end_date);
    this.tenancyForm.reset({
      tenant_id: String(tenancy.tenant?.id ?? ''),
      rent_amount: String(tenancy.rent_amount ?? ''),
      rent_due_day: tenancy.rent_due_day,
      start_date: tenancy.start_date,
      duration_months: this.originalTermMonths,
    });
    this.panel.set('edit-tenancy');
  }

  openAgreements(property: PropertyRecord): void {
    this.selected.set(property);
    this.selectedTenancy.set(null);
    this.panel.set('agreements');
    this.agreementsLoading.set(true);
    this.agreementsProperty.set(null);

    this.portfolio.getProperty(property.id).subscribe({
      next: (detail) => {
        this.agreementsProperty.set(detail);
        this.selected.set(detail);
        this.agreementsLoading.set(false);
      },
      error: (err) => {
        this.agreementsLoading.set(false);
        this.notifyError(err);
        this.closePanel();
      },
    });
  }

  openRenew(property: PropertyRecord, tenancy: ActiveTenancySummary | TenancyRecord): void {
    this.selected.set(property);
    this.selectedTenancy.set({
      id: tenancy.id,
      rent_amount: tenancy.rent_amount,
      rent_due_day: tenancy.rent_due_day,
      start_date: tenancy.start_date,
      end_date: tenancy.end_date,
      status: tenancy.status,
      tenant:
        'tenant' in tenancy && tenancy.tenant
          ? {
              id: tenancy.tenant.id,
              name: tenancy.tenant.name,
              email: tenancy.tenant.email,
            }
          : null,
    });
    this.renewForm.reset({
      duration_months: 12,
      rent_amount: String(tenancy.rent_amount ?? ''),
    });
    this.panel.set('renew');
  }

  closePanel(): void {
    this.panel.set('closed');
    this.selected.set(null);
    this.selectedTenancy.set(null);
    this.originalTermMonths = null;
    this.agreementsProperty.set(null);
    this.agreementsLoading.set(false);
  }

  saveProperty(): void {
    this.propertyForm.markAllAsTouched();
    if (this.propertyForm.invalid || this.saving()) {
      return;
    }

    const { name, address } = this.propertyForm.getRawValue();
    const payload = { name, address: address.trim() || null };
    this.saving.set(true);

    const selected = this.selected();
    const request$ = selected
      ? this.portfolio.updateProperty(selected.id, payload)
      : this.portfolio.createProperty(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(selected ? 'Property updated.' : 'Property added.');
        this.closePanel();
        this.reload();
      },
      error: (err) => {
        this.saving.set(false);
        this.notifyError(err);
      },
    });
  }

  async deleteProperty(property: PropertyRecord): Promise<void> {
    const ok = await this.confirm.open({
      title: 'Delete property',
      body: `Delete “${property.name}”? This cannot be undone. Active agreements must be ended first.`,
      confirmLabel: 'Delete property',
      tone: 'danger',
    });
    if (!ok) {
      return;
    }

    this.portfolio.deleteProperty(property.id).subscribe({
      next: () => {
        this.toast.success('Property deleted.');
        this.reload();
      },
      error: (err) => this.notifyError(err),
    });
  }

  saveTenancy(): void {
    this.tenancyForm.markAllAsTouched();
    const property = this.selected();
    if (this.tenancyForm.invalid || !property || this.saving()) {
      return;
    }

    const value = this.tenancyForm.getRawValue();
    const editingId = this.panel() === 'edit-tenancy' ? this.selectedTenancy()?.id : null;
    this.saving.set(true);

    const termMonths = Number(value.duration_months) as TermMonths;
    const request$ = editingId
      ? this.portfolio.updateTenancy(editingId, {
          tenant_id: Number(value.tenant_id),
          rent_amount: Number(value.rent_amount),
          rent_due_day: Number(value.rent_due_day),
          start_date: value.start_date,
          ...(termMonths !== this.originalTermMonths ? { duration_months: termMonths } : {}),
        })
      : this.portfolio.createTenancy({
          property_id: property.id,
          tenant_id: Number(value.tenant_id),
          rent_amount: Number(value.rent_amount),
          rent_due_day: Number(value.rent_due_day),
          start_date: value.start_date,
          duration_months: termMonths,
        });

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(editingId ? 'Tenancy updated.' : 'Tenancy started.');
        const current = this.selected();
        this.reload();
        if (current) {
          this.openAgreements(current);
        } else {
          this.closePanel();
        }
      },
      error: (err) => {
        this.saving.set(false);
        this.notifyError(err);
      },
    });
  }

  saveRenew(): void {
    this.renewForm.markAllAsTouched();
    const tenancyId = this.selectedTenancy()?.id;
    if (this.renewForm.invalid || !tenancyId || this.saving()) {
      return;
    }

    const value = this.renewForm.getRawValue();
    this.saving.set(true);

    this.portfolio
      .renewTenancy(tenancyId, {
        duration_months: Number(value.duration_months),
        rent_amount: value.rent_amount ? Number(value.rent_amount) : undefined,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toast.success('Agreement renewed.');
          const property = this.selected();
          this.reload();
          if (property) {
            this.openAgreements(property);
          } else {
            this.closePanel();
          }
        },
        error: (err) => {
          this.saving.set(false);
          this.notifyError(err);
        },
      });
  }

  protected setTenancyTerm(months: TermMonths): void {
    this.tenancyForm.controls.duration_months.setValue(months);
  }

  protected setRenewTerm(months: TermMonths): void {
    this.renewForm.controls.duration_months.setValue(months);
  }

  protected computedEndDate(startDate: string, months: number): string {
    const iso = this.endDateIso(startDate, months);
    if (!iso) {
      return '—';
    }

    return new Date(`${iso}T00:00:00`).toLocaleDateString('en-NG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  protected inferTermMonths(startDate: string, endDate: string): TermMonths {
    for (const months of [12, 6, 1] as TermMonths[]) {
      if (this.endDateIso(startDate, months) === endDate) {
        return months;
      }
    }
    return 12;
  }

  private endDateIso(startDate: string, months: number): string | null {
    if (!startDate || !months) {
      return null;
    }

    const start = new Date(`${startDate}T00:00:00`);
    if (Number.isNaN(start.getTime())) {
      return null;
    }

    const end = new Date(start);
    end.setMonth(end.getMonth() + months);
    end.setDate(end.getDate() - 1);

    return this.toIsoDate(end);
  }

  private todayIso(): string {
    return this.toIsoDate(new Date());
  }

  private toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  protected renewStartPreview(): string {
    const currentEnd = this.selectedTenancy()?.end_date;
    if (!currentEnd) {
      return '—';
    }

    const start = new Date(`${currentEnd}T00:00:00`);
    start.setDate(start.getDate() + 1);

    const year = start.getFullYear();
    const month = String(start.getMonth() + 1).padStart(2, '0');
    const day = String(start.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  async endTenancy(tenancy: ActiveTenancySummary | TenancyRecord): Promise<void> {
    const tenantName =
      'tenant' in tenancy && tenancy.tenant ? tenancy.tenant.name : 'this tenant';
    const ok = await this.confirm.open({
      title: 'End tenancy',
      body: `End the active agreement for ${tenantName}? They will be marked as unassigned.`,
      confirmLabel: 'End tenancy',
      tone: 'danger',
    });
    if (!ok) {
      return;
    }

    this.portfolio.endTenancy(tenancy.id).subscribe({
      next: () => {
        this.toast.success('Tenancy ended.');
        this.reload();
        const property = this.selected();
        if (this.panel() === 'agreements' && property) {
          this.openAgreements(property);
        }
      },
      error: (err) => this.notifyError(err),
    });
  }

  money(amountNgn: number): string {
    return this.currency.formatFromNgn(amountNgn);
  }

  availableTenants(): TenantRecord[] {
    const currentTenantId = this.panel() === 'edit-tenancy' ? this.selectedTenancy()?.tenant?.id : null;
    return this.tenants().filter(
      (tenant) => !tenant.active_tenancy || tenant.id === currentTenantId,
    );
  }

  truncateAddress(address: string | null | undefined, max = 36): string {
    const value = address?.trim();
    if (!value) {
      return '—';
    }
    if (value.length <= max) {
      return value;
    }
    return `${value.slice(0, max - 1).trimEnd()}…`;
  }

  canStartTenancy(): boolean {
    return !!this.limits()?.can_add_tenancy && this.availableTenants().length > 0;
  }

  activeAgreements(): TenancyRecord[] {
    return (this.agreementsProperty()?.tenancies ?? []).filter(
      (tenancy) => tenancy.status === 'active',
    );
  }

  /** Renew is offered in the final week of an active agreement (including overdue actives). */
  canRenew(tenancy: ActiveTenancySummary | TenancyRecord): boolean {
    if (tenancy.status !== 'active') {
      return false;
    }

    const end = new Date(`${tenancy.end_date}T00:00:00`);
    if (Number.isNaN(end.getTime())) {
      return false;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysLeft = Math.ceil((end.getTime() - today.getTime()) / 86_400_000);
    return daysLeft <= 7;
  }

  dueLabel(day: number): string {
    const suffix =
      day % 10 === 1 && day !== 11
        ? 'st'
        : day % 10 === 2 && day !== 12
          ? 'nd'
          : day % 10 === 3 && day !== 13
            ? 'rd'
            : 'th';
    return `${day}${suffix}`;
  }

  statusLabel(status: string): string {
    return status.replace(/_/g, ' ');
  }

  private notifyError(error: unknown): void {
    const message = this.auth.extractErrorMessage(error);
    if (error instanceof HttpErrorResponse && (error.status === 422 || error.status === 403)) {
      this.toast.warning(message);
      return;
    }
    this.toast.danger(message);
  }
}
