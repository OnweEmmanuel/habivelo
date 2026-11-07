import { HttpErrorResponse } from '@angular/common/http';
import { Component, HostListener, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';

import { AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import {
  PlanLimitsInfo,
  PortfolioService,
  PropertyRecord,
  TenantRecord,
} from '../core/portfolio.service';
import { ConfirmService } from '../shared/confirm.service';
import {
  faBuilding,
  faChevronLeft,
  faChevronRight,
  faCopy,
  faCrown,
  faEnvelope,
  faLink,
  faMagnifyingGlass,
  faPen,
  faPhone,
  faPlus,
  faTrashCan,
  faUserPlus,
  faUsers,
  faWrench,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../shared/fa-icon';
import { createTableState } from '../shared/table-state';
import { TenancyDialog } from '../shared/tenancy-dialog';
import { Tooltip } from '../shared/tooltip';
import { ToastService } from '../shared/toast.service';

type PanelMode = 'closed' | 'create' | 'edit' | 'link';
type TenantFilter = 'all' | 'housed' | 'unassigned';

@Component({
  selector: 'app-tenants',
  imports: [ReactiveFormsModule, FaIcon, TenancyDialog, Tooltip],
  templateUrl: './tenants.html',
  styleUrl: './tenants.scss',
})
export class Tenants implements OnInit {
  private readonly title = inject(Title);
  private readonly fb = inject(FormBuilder);
  private readonly portfolio = inject(PortfolioService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly currency = inject(CurrencyService);

  protected readonly icons = {
    property: faBuilding,
    copy: faCopy,
    crown: faCrown,
    email: faEnvelope,
    link: faLink,
    edit: faPen,
    phone: faPhone,
    add: faPlus,
    remove: faTrashCan,
    addTenant: faUserPlus,
    tenants: faUsers,
    report: faWrench,
    close: faXmark,
    prev: faChevronLeft,
    next: faChevronRight,
    search: faMagnifyingGlass,
  };

  readonly loading = signal(true);
  readonly tenants = signal<TenantRecord[]>([]);
  readonly limits = signal<PlanLimitsInfo | null>(null);
  readonly panel = signal<PanelMode>('closed');
  readonly selected = signal<TenantRecord | null>(null);
  readonly saving = signal(false);
  readonly properties = signal<PropertyRecord[]>([]);
  /** Whether another active agreement fits in the plan (from the properties endpoint). */
  readonly canAddTenancy = signal(true);
  readonly filter = signal<TenantFilter>('all');

  readonly filtered = computed(() => {
    const filter = this.filter();
    return this.tenants().filter((t) =>
      filter === 'all' ? true : filter === 'housed' ? !!t.active_tenancy : !t.active_tenancy,
    );
  });

  readonly table = createTableState(
    this.filtered,
    (t) =>
      `${t.name} ${t.email} ${t.phone ?? ''} ${t.active_property?.name ?? ''} ${t.payment_reference ?? ''}`,
  );

  readonly filters: { id: TenantFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'housed', label: 'Housed' },
    { id: 'unassigned', label: 'Unassigned' },
  ];

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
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
    this.title.setTitle('Tenants | Habivelo');
    this.reload();
    this.loadProperties();
  }

  private loadProperties(): void {
    this.portfolio.listProperties().subscribe({
      next: (response) => {
        this.properties.set(response.properties);
        this.canAddTenancy.set(response.limits.can_add_tenancy !== false);
      },
      error: () => undefined,
    });
  }

  /** Start an agreement for this tenant right here, picking the property in the dialog. */
  openLink(tenant: TenantRecord): void {
    this.selected.set(tenant);
    this.panel.set('link');
  }

  onLinked(): void {
    this.closePanel();
    this.reload();
    this.loadProperties();
  }

  filterCount(filter: TenantFilter): number {
    return filter === 'all'
      ? this.tenants().length
      : filter === 'housed'
        ? this.housedCount()
        : this.tenants().length - this.housedCount();
  }

  reload(): void {
    this.loading.set(true);
    this.portfolio.listTenants().subscribe({
      next: (response) => {
        this.tenants.set(response.tenants);
        this.limits.set(response.limits);
        this.loading.set(false);
      },
      error: (err) => {
        this.notifyError(err);
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.selected.set(null);
    this.form.reset({ name: '', email: '', phone: '' });
    this.panel.set('create');
  }

  openEdit(tenant: TenantRecord): void {
    this.selected.set(tenant);
    this.form.setValue({
      name: tenant.name,
      email: tenant.email ?? '',
      phone: tenant.phone ?? '',
    });
    this.panel.set('edit');
  }

  closePanel(): void {
    this.panel.set('closed');
    this.selected.set(null);
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) {
      return;
    }

    const { name, email, phone } = this.form.getRawValue();
    const payload = {
      name,
      email: email.trim(),
      phone: phone.trim() || null,
    };

    this.saving.set(true);
    const selected = this.selected();
    const request$ = selected
      ? this.portfolio.updateTenant(selected.id, payload)
      : this.portfolio.createTenant(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(selected ? 'Tenant updated.' : 'Tenant added.');
        this.closePanel();
        this.reload();
      },
      error: (err) => {
        this.saving.set(false);
        this.notifyError(err);
      },
    });
  }

  async copyReportLink(tenant: TenantRecord): Promise<void> {
    if (!tenant.request_url) {
      this.toast.warning('No report link available yet.');
      return;
    }

    try {
      await navigator.clipboard.writeText(tenant.request_url);
      this.toast.success(`Copied maintenance link for ${tenant.name}.`);
    } catch {
      this.toast.danger('Unable to copy link from this browser.');
    }
  }

  async copyPaymentReference(tenant: TenantRecord): Promise<void> {
    if (!tenant.payment_reference) {
      this.toast.warning('No payment reference available yet.');
      return;
    }

    try {
      await navigator.clipboard.writeText(tenant.payment_reference);
      this.toast.success(`Copied payment reference for ${tenant.name}.`);
    } catch {
      this.toast.danger('Unable to copy reference from this browser.');
    }
  }

  async deleteTenant(tenant: TenantRecord): Promise<void> {
    const ok = await this.confirm.open({
      title: 'Delete tenant',
      body: `Delete “${tenant.name}”? This cannot be undone.`,
      confirmLabel: 'Delete tenant',
      tone: 'danger',
    });
    if (!ok) {
      return;
    }

    this.portfolio.deleteTenant(tenant.id).subscribe({
      next: () => {
        this.toast.success('Tenant deleted.');
        this.reload();
      },
      error: (err) => this.notifyError(err),
    });
  }

  money(amountNgn: number): string {
    return this.currency.formatFromNgn(amountNgn);
  }

  initials(name: string | null | undefined): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    return (
      (parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
    ).toUpperCase();
  }

  housedCount(): number {
    return this.tenants().filter((t) => t.active_tenancy).length;
  }

  dueLabel(day: number): string {
    const teen = day % 100 >= 11 && day % 100 <= 13;
    const suffix = teen ? 'th' : (['th', 'st', 'nd', 'rd'][day % 10] ?? 'th');
    return `${day}${suffix}`;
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

  /** Percentage of a plan limit in use, for the usage meter. */
  usage(used: number, max: number | null | undefined): number {
    return max ? Math.min(100, Math.round((used / max) * 100)) : 0;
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
