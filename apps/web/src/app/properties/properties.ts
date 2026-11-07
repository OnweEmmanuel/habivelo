import { HttpErrorResponse } from '@angular/common/http';
import { Component, HostListener, OnInit, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';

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
import {
  faArrowRight,
  faArrowsRotate,
  faBuilding,
  faChevronLeft,
  faChevronRight,
  faMagnifyingGlass,
  faCrown,
  faFileSignature,
  faLocationDot,
  faPen,
  faPlus,
  faStop,
  faTrashCan,
  faUserPlus,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../shared/fa-icon';
import { createTableState } from '../shared/table-state';
import { TERM_OPTIONS, TenancyDialog, TermMonths, termEndIso } from '../shared/tenancy-dialog';
import { ToastService } from '../shared/toast.service';
import { Tooltip } from '../shared/tooltip';

type PanelMode = 'closed' | 'create' | 'edit' | 'tenancy' | 'edit-tenancy' | 'renew' | 'agreements';

@Component({
  selector: 'app-properties',
  imports: [ReactiveFormsModule, FaIcon, TenancyDialog, Tooltip],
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
  /** Agreements stays open underneath while a tenancy or renew dialog is on top. */
  readonly agreementsOpen = signal(false);

  readonly table = createTableState(
    this.properties,
    (p) =>
      `${p.name} ${p.address ?? ''} ${p.active_tenancies.map((t) => t.tenant?.name ?? '').join(' ')}`,
  );
  readonly saving = signal(false);

  protected readonly icons = {
    arrow: faArrowRight,
    renew: faArrowsRotate,
    property: faBuilding,
    crown: faCrown,
    lease: faFileSignature,
    pin: faLocationDot,
    edit: faPen,
    add: faPlus,
    end: faStop,
    remove: faTrashCan,
    addTenant: faUserPlus,
    close: faXmark,
    prev: faChevronLeft,
    next: faChevronRight,
    search: faMagnifyingGlass,
  };

  readonly propertyForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    address: [''],
  });

  readonly termOptions = TERM_OPTIONS;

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
      this.dismiss();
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

    this.panel.set('edit-tenancy');
  }

  openAgreements(property: PropertyRecord): void {
    this.agreementsOpen.set(true);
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

  /** Close the top dialog: back to Agreements if it is open underneath, otherwise close everything. */
  dismiss(): void {
    if (this.agreementsOpen() && this.panel() !== 'agreements') {
      this.selectedTenancy.set(null);
      this.panel.set('agreements');
      return;
    }
    this.closePanel();
  }

  /** Reload the agreements list in place, keeping the dialog and its scroll position. */
  refreshAgreements(): void {
    const property = this.selected();
    if (!property) {
      return;
    }
    this.portfolio.getProperty(property.id).subscribe({
      next: (detail) => {
        this.agreementsProperty.set(detail);
        this.selected.set(detail);
      },
      error: (err) => this.notifyError(err),
    });
  }

  /** After a tenancy is started, edited or renewed. */
  onTenancySaved(): void {
    this.reload();
    if (this.agreementsOpen()) {
      this.selectedTenancy.set(null);
      this.panel.set('agreements');
      this.refreshAgreements();
    } else {
      this.closePanel();
    }
  }

  closePanel(): void {
    this.panel.set('closed');
    this.agreementsOpen.set(false);
    this.selected.set(null);
    this.selectedTenancy.set(null);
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
          this.onTenancySaved();
        },
        error: (err) => {
          this.saving.set(false);
          this.notifyError(err);
        },
      });
  }

  protected setRenewTerm(months: TermMonths): void {
    this.renewForm.controls.duration_months.setValue(months);
  }

  protected computedEndDate(startDate: string, months: number): string {
    const iso = termEndIso(startDate, months);
    if (!iso) {
      return '—';
    }

    return new Date(`${iso}T00:00:00`).toLocaleDateString('en-NG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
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
    const tenantName = 'tenant' in tenancy && tenancy.tenant ? tenancy.tenant.name : 'this tenant';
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
        if (this.agreementsOpen()) {
          this.refreshAgreements();
        }
      },
      error: (err) => this.notifyError(err),
    });
  }

  money(amountNgn: number): string {
    return this.currency.formatFromNgn(amountNgn);
  }

  availableTenants(): TenantRecord[] {
    const currentTenantId =
      this.panel() === 'edit-tenancy' ? this.selectedTenancy()?.tenant?.id : null;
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

  /** Why a new tenancy can't be started, for the button's tooltip. */
  startTenancyBlocker(): string {
    if (this.limits()?.can_add_tenancy === false) {
      return 'Plan limit reached: end an agreement to start another';
    }
    return 'Every tenant already has an agreement: add a tenant first';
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

  initials(name: string | null | undefined): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    return (
      (parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
    ).toUpperCase();
  }

  /** Total monthly rent across a property's active agreements. */
  monthlyRoll(property: PropertyRecord): number {
    return property.active_tenancies.reduce((sum, t) => sum + Number(t.rent_amount || 0), 0);
  }

  /** Earliest end date among active agreements, as a short date. */
  nextLeaseEnd(property: PropertyRecord): string | null {
    const ends = property.active_tenancies
      .map((t) => t.end_date)
      .filter(Boolean)
      .sort();
    return ends.length ? this.shortDate(ends[0]) : null;
  }

  shortDate(iso: string | null | undefined): string {
    if (!iso) {
      return '—';
    }
    const date = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
      return iso;
    }
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /** How far through its term an agreement is, 0 to 100. */
  leaseProgress(tenancy: { start_date: string; end_date: string }): number {
    const start = new Date(`${tenancy.start_date}T00:00:00`).getTime();
    const end = new Date(`${tenancy.end_date}T00:00:00`).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      return 0;
    }
    return Math.min(100, Math.max(0, Math.round(((Date.now() - start) / (end - start)) * 100)));
  }

  daysLeftLabel(endDate: string): string {
    const end = new Date(`${endDate}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Math.ceil((end.getTime() - today.getTime()) / 86_400_000);
    if (Number.isNaN(days)) {
      return '';
    }
    if (days < 0) {
      return `Ended ${Math.abs(days)} day${days === -1 ? '' : 's'} ago`;
    }
    if (days === 0) {
      return 'Ends today';
    }
    if (days <= 60) {
      return `${days} day${days === 1 ? '' : 's'} left`;
    }
    return `${Math.round(days / 30)} months left`;
  }

  /** Percentage of a plan limit in use, for the usage meters. */
  usage(used: number, max: number | null | undefined): number {
    if (!max) {
      return 0;
    }
    return Math.min(100, Math.round((used / max) * 100));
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
