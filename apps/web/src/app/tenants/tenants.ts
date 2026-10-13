import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import { PlanLimitsInfo, PortfolioService, TenantRecord } from '../core/portfolio.service';
import { Icon } from '../shared/icons';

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
  protected readonly currency = inject(CurrencyService);

  readonly loading = signal(true);
  readonly tenants = signal<TenantRecord[]>([]);
  readonly limits = signal<PlanLimitsInfo | null>(null);
  readonly panel = signal<PanelMode>('closed');
  readonly selected = signal<TenantRecord | null>(null);
  readonly status = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    email: ['', [Validators.email]],
    phone: [''],
  });

  ngOnInit(): void {
    this.title.setTitle('Tenants | Habivelo');
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.portfolio.listTenants().subscribe({
      next: (response) => {
        this.tenants.set(response.tenants);
        this.limits.set(response.limits);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(this.auth.extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.selected.set(null);
    this.form.reset({ name: '', email: '', phone: '' });
    this.panel.set('create');
    this.status.set(null);
    this.error.set(null);
  }

  openEdit(tenant: TenantRecord): void {
    this.selected.set(tenant);
    this.form.setValue({
      name: tenant.name,
      email: tenant.email ?? '',
      phone: tenant.phone ?? '',
    });
    this.panel.set('edit');
    this.status.set(null);
    this.error.set(null);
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
      email: email.trim() || null,
      phone: phone.trim() || null,
    };

    this.saving.set(true);
    this.error.set(null);
    const selected = this.selected();
    const request$ = selected
      ? this.portfolio.updateTenant(selected.id, payload)
      : this.portfolio.createTenant(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.status.set(selected ? 'Tenant updated.' : 'Tenant added.');
        this.closePanel();
        this.reload();
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(this.auth.extractErrorMessage(err));
      },
    });
  }

  deleteTenant(tenant: TenantRecord): void {
    if (!confirm(`Delete “${tenant.name}”?`)) {
      return;
    }
    this.portfolio.deleteTenant(tenant.id).subscribe({
      next: () => {
        this.status.set('Tenant deleted.');
        this.reload();
      },
      error: (err) => this.error.set(this.auth.extractErrorMessage(err)),
    });
  }

  money(amountNgn: number): string {
    return this.currency.formatFromNgn(amountNgn);
  }
}
