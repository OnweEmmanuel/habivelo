import { Component, OnInit, inject, signal } from '@angular/core';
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
  TenantRecord,
} from '../core/portfolio.service';
import { Icon } from '../shared/icons';

type PanelMode = 'closed' | 'create' | 'edit' | 'tenancy' | 'renew';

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
  protected readonly currency = inject(CurrencyService);

  readonly loading = signal(true);
  readonly properties = signal<PropertyRecord[]>([]);
  readonly tenants = signal<TenantRecord[]>([]);
  readonly limits = signal<PlanLimitsInfo | null>(null);
  readonly panel = signal<PanelMode>('closed');
  readonly selected = signal<PropertyRecord | null>(null);
  readonly selectedTenancy = signal<ActiveTenancySummary | null>(null);
  readonly status = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);

  readonly propertyForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    address: [''],
  });

  readonly tenancyForm = this.fb.nonNullable.group({
    tenant_id: ['', Validators.required],
    rent_amount: ['', [Validators.required, Validators.min(0)]],
    rent_due_day: [5, [Validators.required, Validators.min(1), Validators.max(28)]],
    start_date: ['', Validators.required],
    end_date: ['', Validators.required],
  });

  readonly renewForm = this.fb.nonNullable.group({
    duration_months: [12, [Validators.required, Validators.min(1), Validators.max(120)]],
    rent_amount: [''],
  });

  ngOnInit(): void {
    this.title.setTitle('Properties | Habivelo');
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.portfolio.listProperties().subscribe({
      next: (response) => {
        this.properties.set(response.properties);
        this.limits.set(response.limits);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(this.auth.extractErrorMessage(err));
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
    this.status.set(null);
    this.error.set(null);
  }

  openEdit(property: PropertyRecord): void {
    this.selected.set(property);
    this.selectedTenancy.set(null);
    this.propertyForm.setValue({
      name: property.name,
      address: property.address ?? '',
    });
    this.panel.set('edit');
    this.status.set(null);
    this.error.set(null);
  }

  openTenancy(property: PropertyRecord): void {
    this.selected.set(property);
    this.selectedTenancy.set(null);
    const today = new Date().toISOString().slice(0, 10);
    this.tenancyForm.reset({
      tenant_id: '',
      rent_amount: '',
      rent_due_day: 5,
      start_date: today,
      end_date: '',
    });
    this.panel.set('tenancy');
    this.status.set(null);
    this.error.set(null);
  }

  openRenew(property: PropertyRecord, tenancy: ActiveTenancySummary): void {
    this.selected.set(property);
    this.selectedTenancy.set(tenancy);
    this.renewForm.reset({
      duration_months: 12,
      rent_amount: String(tenancy.rent_amount ?? ''),
    });
    this.panel.set('renew');
    this.status.set(null);
    this.error.set(null);
  }

  closePanel(): void {
    this.panel.set('closed');
    this.selected.set(null);
    this.selectedTenancy.set(null);
  }

  saveProperty(): void {
    this.propertyForm.markAllAsTouched();
    if (this.propertyForm.invalid || this.saving()) {
      return;
    }

    const { name, address } = this.propertyForm.getRawValue();
    const payload = { name, address: address.trim() || null };
    this.saving.set(true);
    this.error.set(null);

    const selected = this.selected();
    const request$ = selected
      ? this.portfolio.updateProperty(selected.id, payload)
      : this.portfolio.createProperty(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.status.set(selected ? 'Property updated.' : 'Property added.');
        this.closePanel();
        this.reload();
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(this.auth.extractErrorMessage(err));
      },
    });
  }

  deleteProperty(property: PropertyRecord): void {
    if (!confirm(`Delete “${property.name}”?`)) {
      return;
    }
    this.portfolio.deleteProperty(property.id).subscribe({
      next: () => {
        this.status.set('Property deleted.');
        this.reload();
      },
      error: (err) => this.error.set(this.auth.extractErrorMessage(err)),
    });
  }

  saveTenancy(): void {
    this.tenancyForm.markAllAsTouched();
    const property = this.selected();
    if (this.tenancyForm.invalid || !property || this.saving()) {
      return;
    }

    const value = this.tenancyForm.getRawValue();
    this.saving.set(true);
    this.error.set(null);

    this.portfolio
      .createTenancy({
        property_id: property.id,
        tenant_id: Number(value.tenant_id),
        rent_amount: Number(value.rent_amount),
        rent_due_day: Number(value.rent_due_day),
        start_date: value.start_date,
        end_date: value.end_date,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.status.set('Tenancy started.');
          this.closePanel();
          this.reload();
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(this.auth.extractErrorMessage(err));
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
    this.error.set(null);

    this.portfolio
      .renewTenancy(tenancyId, {
        duration_months: Number(value.duration_months),
        rent_amount: value.rent_amount ? Number(value.rent_amount) : undefined,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.status.set('Agreement renewed.');
          this.closePanel();
          this.reload();
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(this.auth.extractErrorMessage(err));
        },
      });
  }

  endTenancy(tenancy: ActiveTenancySummary): void {
    if (!confirm(`End the tenancy for ${tenancy.tenant?.name ?? 'this tenant'}?`)) {
      return;
    }

    this.portfolio.endTenancy(tenancy.id).subscribe({
      next: () => {
        this.status.set('Tenancy ended.');
        this.reload();
      },
      error: (err) => this.error.set(this.auth.extractErrorMessage(err)),
    });
  }

  money(amountNgn: number): string {
    return this.currency.formatFromNgn(amountNgn);
  }

  availableTenants(): TenantRecord[] {
    return this.tenants().filter((tenant) => !tenant.active_tenancy);
  }

  tenantNames(property: PropertyRecord): string {
    const names = (property.active_tenancies ?? [])
      .map((row) => row.tenant?.name)
      .filter((name): name is string => !!name);
    return names.length ? names.join(', ') : '—';
  }

  canStartTenancy(): boolean {
    return !!this.limits()?.can_add_tenancy && this.availableTenants().length > 0;
  }
}
