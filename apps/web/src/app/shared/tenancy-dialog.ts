import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { faFileSignature, faXmark } from '@fortawesome/free-solid-svg-icons';

import { AuthService } from '../core/auth.service';
import {
  ActiveTenancySummary,
  PortfolioService,
  PropertyRecord,
  TenancyRecord,
  TenantRecord,
} from '../core/portfolio.service';
import { FaIcon } from './fa-icon';
import { ToastService } from './toast.service';

export type TermMonths = 1 | 6 | 12;

export const TERM_OPTIONS: { months: TermMonths; label: string; hint: string }[] = [
  { months: 12, label: '12 months', hint: 'Standard fixed term' },
  { months: 6, label: '6 months', hint: 'Shorter fixed term' },
  { months: 1, label: 'Month to month', hint: 'Renews one month at a time' },
];

/** Inclusive end date for a term: a 12-month lease from 1 Aug ends 31 Jul. */
export function termEndIso(startDate: string, months: number): string | null {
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
  return toIsoDate(end);
}

export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Start or edit a tenancy (the agreement linking a tenant to a property).
 * Used from Properties (property fixed, pick a tenant) and from Tenants (tenant fixed, pick a property).
 */
@Component({
  selector: 'app-tenancy-dialog',
  imports: [ReactiveFormsModule, RouterLink, FaIcon],
  template: `
    <div class="hv-modal" [class.stacked]="stacked()" role="presentation">
      <button
        type="button"
        class="hv-modal-backdrop"
        aria-label="Close dialog"
        (click)="closed.emit()"
      ></button>
      <div
        class="hv-modal-dialog wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tenancy-title"
      >
        <div class="hv-modal-head">
          <div>
            <span class="hv-label">{{ contextLabel() }}</span>
            <h2 id="tenancy-title">{{ editing() ? 'Edit tenancy' : 'Start a tenancy' }}</h2>
            @if (!editing()) {
              <p>Links a tenant to a property with rent, a due day and a term.</p>
            }
          </div>
          <button
            type="button"
            class="hv-icon-btn"
            [attr.aria-label]="stacked() ? 'Back to agreements' : 'Close'"
            (click)="closed.emit()"
          >
            <app-fa [icon]="icons.close" />
          </button>
        </div>

        @if (blocker(); as message) {
          <div class="tenancy-blocker">
            <span class="hv-ico"><app-fa [icon]="icons.lease" /></span>
            <p>
              {{ message }}
              @if (!tenant() && availableTenants().length === 0) {
                <a routerLink="/app/tenants" (click)="closed.emit()">Add a tenant</a>
                first.
              } @else if (!property() && properties().length === 0) {
                <a routerLink="/app/properties" (click)="closed.emit()">Add a property</a>
                first.
              }
            </p>
          </div>
          <div class="hv-modal-actions">
            <button class="hv-btn hv-btn-secondary" type="button" (click)="closed.emit()">
              {{ stacked() ? 'Back' : 'Close' }}
            </button>
          </div>
        } @else {
          <form class="hv-form two" [formGroup]="form" (ngSubmit)="save()" novalidate>
            @if (!property()) {
              <div class="hv-field" [class.span]="!!tenant()">
                <label for="tenancy-property">Property</label>
                <select id="tenancy-property" class="hv-input" formControlName="property_id">
                  <option value="" disabled>Choose a property</option>
                  @for (p of properties(); track p.id) {
                    <option [value]="p.id">{{ p.name }}</option>
                  }
                </select>
              </div>
            }
            @if (!tenant()) {
              <div class="hv-field" [class.span]="!!property()">
                <label for="tenancy-tenant">Tenant</label>
                <select id="tenancy-tenant" class="hv-input" formControlName="tenant_id">
                  <option value="" disabled>Choose a tenant</option>
                  @for (t of availableTenants(); track t.id) {
                    <option [value]="t.id">{{ t.name }}</option>
                  }
                </select>
              </div>
            }
            <div class="hv-field">
              <label for="tenancy-rent">Monthly rent (₦)</label>
              <input
                id="tenancy-rent"
                class="hv-input"
                type="number"
                min="0"
                step="1000"
                inputmode="numeric"
                formControlName="rent_amount"
                placeholder="450000"
              />
            </div>
            <div class="hv-field">
              <label for="tenancy-due">Rent due day</label>
              <input
                id="tenancy-due"
                class="hv-input"
                type="number"
                min="1"
                max="28"
                formControlName="rent_due_day"
              />
              <span class="hv-hint">Day of the month, 1 to 28.</span>
            </div>
            <div class="hv-field span">
              <label for="tenancy-start">Start date</label>
              <input id="tenancy-start" class="hv-input" type="date" formControlName="start_date" />
            </div>
            <div class="hv-field span">
              <span class="hv-field-label" id="tenancy-term-label">Term</span>
              <div class="hv-choices" role="group" aria-labelledby="tenancy-term-label">
                @for (option of termOptions; track option.months) {
                  <button
                    type="button"
                    class="hv-choice"
                    [class.selected]="form.controls.duration_months.value === option.months"
                    [attr.aria-pressed]="form.controls.duration_months.value === option.months"
                    (click)="form.controls.duration_months.setValue(option.months)"
                  >
                    <b>{{ option.label }}</b>
                    <span>{{ option.hint }}</span>
                  </button>
                }
              </div>
              <span class="hv-hint">
                Ends
                <b>{{
                  endLabel(form.controls.start_date.value, form.controls.duration_months.value)
                }}</b>
              </span>
            </div>
            <div class="hv-modal-actions span">
              <button
                class="hv-btn hv-btn-primary"
                type="submit"
                [disabled]="form.invalid || saving()"
                [attr.aria-busy]="saving() ? 'true' : null"
              >
                {{ saving() ? 'Saving…' : editing() ? 'Save changes' : 'Start agreement' }}
              </button>
              <button class="hv-btn hv-btn-secondary" type="button" (click)="closed.emit()">
                {{ stacked() ? 'Back' : 'Cancel' }}
              </button>
            </div>
          </form>
        }
      </div>
    </div>
  `,
  styles: `
    .tenancy-blocker {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 18px;
      border: 1px dashed var(--hv-line-strong);
      border-radius: 20px;
      color: var(--hv-ice-muted);
    }

    .tenancy-blocker a {
      font-weight: 700;
      color: var(--hv-ice);
      text-decoration-color: var(--hv-red);
    }
  `,
})
export class TenancyDialog implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly portfolio = inject(PortfolioService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  /** Fixed property (opened from Properties). Leave empty to let the user pick one. */
  readonly property = input<PropertyRecord | null>(null);
  /** Fixed tenant (opened from Tenants). Leave empty to let the user pick one. */
  readonly tenant = input<TenantRecord | null>(null);
  /** The agreement being edited; empty when starting a new one. */
  readonly tenancy = input<ActiveTenancySummary | TenancyRecord | null>(null);
  readonly properties = input<PropertyRecord[]>([]);
  readonly tenants = input<TenantRecord[]>([]);
  /** The plan has no room for another active agreement. */
  readonly limitReached = input(false);
  /** Sits on top of another dialog; closing returns to it. */
  readonly stacked = input(false);

  readonly saved = output<TenancyRecord>();
  readonly closed = output<void>();

  protected readonly icons = { close: faXmark, lease: faFileSignature };
  protected readonly termOptions = TERM_OPTIONS;
  protected readonly saving = signal(false);

  /** Term the agreement had when the dialog opened, so unrelated edits keep its end date. */
  private originalTerm: TermMonths | null = null;

  protected readonly form = this.fb.nonNullable.group({
    property_id: ['', Validators.required],
    tenant_id: ['', Validators.required],
    rent_amount: ['', [Validators.required, Validators.min(0)]],
    rent_due_day: [5, [Validators.required, Validators.min(1), Validators.max(28)]],
    start_date: ['', Validators.required],
    duration_months: [12 as TermMonths, Validators.required],
  });

  protected readonly editing = computed(() => !!this.tenancy());

  protected readonly availableTenants = computed(() => {
    const current = this.tenancy();
    const currentId = current && 'tenant' in current ? current.tenant?.id : null;
    return this.tenants().filter((t) => !t.active_tenancy || t.id === currentId);
  });

  protected readonly contextLabel = computed(
    () => this.property()?.name ?? this.tenant()?.name ?? 'Agreement',
  );

  /** Why the form can't be filled in, if it can't. */
  protected readonly blocker = computed(() => {
    if (this.editing()) {
      return null;
    }
    if (this.limitReached()) {
      return 'Your plan has no room for another active agreement. End one first, or wait for Pro, which is coming soon.';
    }
    if (this.tenant()?.active_tenancy) {
      return `${this.tenant()!.name} already has an active agreement.`;
    }
    if (!this.tenant() && this.availableTenants().length === 0) {
      return 'Every tenant already has an active agreement.';
    }
    if (!this.property() && this.properties().length === 0) {
      return 'You have no properties yet.';
    }
    return null;
  });

  ngOnInit(): void {
    const tenancy = this.tenancy();
    const property =
      this.property() ?? (this.properties().length === 1 ? this.properties()[0] : null);
    if (tenancy) {
      this.originalTerm = this.inferTerm(tenancy.start_date, tenancy.end_date);
    }
    this.form.reset({
      property_id: property ? String(property.id) : '',
      tenant_id: String(
        this.tenant()?.id ?? (tenancy && 'tenant' in tenancy ? (tenancy.tenant?.id ?? '') : ''),
      ),
      rent_amount: tenancy ? String(tenancy.rent_amount ?? '') : '',
      rent_due_day: tenancy?.rent_due_day ?? 5,
      start_date: tenancy?.start_date ?? toIsoDate(new Date()),
      duration_months: this.originalTerm ?? 12,
    });
    // A fixed side never needs choosing; keep it valid even if the field is hidden.
    if (this.editing()) {
      this.form.controls.property_id.clearValidators();
      this.form.controls.property_id.updateValueAndValidity();
    }
  }

  protected endLabel(startDate: string, months: number): string {
    const iso = termEndIso(startDate, months);
    return iso
      ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : '—';
  }

  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) {
      return;
    }
    const value = this.form.getRawValue();
    const term = Number(value.duration_months) as TermMonths;
    const editing = this.tenancy();
    this.saving.set(true);

    const request$ = editing
      ? this.portfolio.updateTenancy(editing.id, {
          tenant_id: Number(value.tenant_id),
          rent_amount: Number(value.rent_amount),
          rent_due_day: Number(value.rent_due_day),
          start_date: value.start_date,
          ...(term !== this.originalTerm ? { duration_months: term } : {}),
        })
      : this.portfolio.createTenancy({
          property_id: Number(value.property_id),
          tenant_id: Number(value.tenant_id),
          rent_amount: Number(value.rent_amount),
          rent_due_day: Number(value.rent_due_day),
          start_date: value.start_date,
          duration_months: term,
        });

    request$.subscribe({
      next: (record) => {
        this.saving.set(false);
        this.toast.success(editing ? 'Tenancy updated.' : 'Tenancy started.');
        this.saved.emit(record);
      },
      error: (err) => {
        this.saving.set(false);
        const message = this.auth.extractErrorMessage(err);
        if (err instanceof HttpErrorResponse && (err.status === 422 || err.status === 403)) {
          this.toast.warning(message);
        } else {
          this.toast.danger(message);
        }
      },
    });
  }

  private inferTerm(startDate: string, endDate: string): TermMonths {
    return ([12, 6, 1] as TermMonths[]).find((m) => termEndIso(startDate, m) === endDate) ?? 12;
  }
}
