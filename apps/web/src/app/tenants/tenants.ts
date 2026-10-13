import { HttpErrorResponse } from '@angular/common/http';
import { Component, HostListener, OnInit, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import { PlanLimitsInfo, PortfolioService, TenantRecord } from '../core/portfolio.service';
import { ConfirmService } from '../shared/confirm.service';
import { Icon } from '../shared/icons';
import { ToastService } from '../shared/toast.service';

type PanelMode = 'closed' | 'create' | 'edit';

@Component({
  selector: 'app-tenants',
  imports: [ReactiveFormsModule, RouterLink, Icon],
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

  readonly loading = signal(true);
  readonly tenants = signal<TenantRecord[]>([]);
  readonly limits = signal<PlanLimitsInfo | null>(null);
  readonly panel = signal<PanelMode>('closed');
  readonly selected = signal<TenantRecord | null>(null);
  readonly saving = signal(false);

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

  private notifyError(error: unknown): void {
    const message = this.auth.extractErrorMessage(error);
    if (error instanceof HttpErrorResponse && (error.status === 422 || error.status === 403)) {
      this.toast.warning(message);
      return;
    }
    this.toast.danger(message);
  }
}
