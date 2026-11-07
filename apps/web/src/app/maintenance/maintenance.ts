import { HttpErrorResponse } from '@angular/common/http';
import { Component, HostListener, OnInit, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import {
  MaintenancePriority,
  MaintenanceRequestRecord,
  MaintenanceService,
  MaintenanceStatus,
} from '../core/maintenance.service';
import { PortfolioService, PropertyRecord, TenantRecord } from '../core/portfolio.service';
import { ConfirmService } from '../shared/confirm.service';
import {
  faBuilding,
  faCheck,
  faChevronLeft,
  faChevronRight,
  faHammer,
  faMagnifyingGlass,
  faPen,
  faPlay,
  faPlus,
  faRotateLeft,
  faTrashCan,
  faUser,
  faWrench,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../shared/fa-icon';
import { createTableState } from '../shared/table-state';
import { Tooltip } from '../shared/tooltip';
import { ToastService } from '../shared/toast.service';

type PanelMode = 'closed' | 'create' | 'edit';
type FilterStatus = 'open' | 'all' | MaintenanceStatus;

@Component({
  selector: 'app-maintenance',
  imports: [ReactiveFormsModule, RouterLink, FaIcon, Tooltip],
  templateUrl: './maintenance.html',
  styleUrl: './maintenance.scss',
})
export class Maintenance implements OnInit {
  private readonly title = inject(Title);
  private readonly fb = inject(FormBuilder);
  private readonly maintenance = inject(MaintenanceService);
  private readonly portfolio = inject(PortfolioService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  readonly loading = signal(true);
  readonly requests = signal<MaintenanceRequestRecord[]>([]);
  readonly openCount = signal(0);
  readonly properties = signal<PropertyRecord[]>([]);
  readonly tenants = signal<TenantRecord[]>([]);
  readonly filter = signal<FilterStatus>('open');
  readonly panel = signal<PanelMode>('closed');
  readonly selected = signal<MaintenanceRequestRecord | null>(null);
  readonly saving = signal(false);

  readonly table = createTableState(
    this.requests,
    (r) => `${r.title} ${r.description ?? ''} ${r.property?.name ?? ''} ${r.tenant?.name ?? ''}`,
  );

  protected readonly icons = {
    property: faBuilding,
    done: faCheck,
    work: faHammer,
    edit: faPen,
    start: faPlay,
    add: faPlus,
    remove: faTrashCan,
    tenant: faUser,
    wrench: faWrench,
    close: faXmark,
    prev: faChevronLeft,
    next: faChevronRight,
    search: faMagnifyingGlass,
    reopen: faRotateLeft,
  };

  readonly filters: { id: FilterStatus; label: string }[] = [
    { id: 'open', label: 'Open' },
    { id: 'queued', label: 'Queued' },
    { id: 'in_progress', label: 'In progress' },
    { id: 'done', label: 'Done' },
    { id: 'all', label: 'All' },
  ];

  readonly priorities: { id: MaintenancePriority; label: string; hint: string }[] = [
    { id: 'low', label: 'Low', hint: 'When convenient' },
    { id: 'medium', label: 'Medium', hint: 'Within the week' },
    { id: 'high', label: 'High', hint: 'Needs attention now' },
  ];

  /** Steps shown on each card's tracker. */
  readonly steps: { id: MaintenanceStatus; label: string }[] = [
    { id: 'queued', label: 'Queued' },
    { id: 'in_progress', label: 'In progress' },
    { id: 'done', label: 'Done' },
  ];

  readonly form = this.fb.nonNullable.group({
    property_id: ['', Validators.required],
    tenant_id: [''],
    title: ['', [Validators.required, Validators.maxLength(255)]],
    description: [''],
    priority: ['medium' as MaintenancePriority, Validators.required],
    status: ['queued' as MaintenanceStatus, Validators.required],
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
    this.title.setTitle('Maintenance | Habivelo');
    this.reload();
    this.portfolio.listProperties().subscribe({
      next: (response) => this.properties.set(response.properties),
      error: () => undefined,
    });
    this.portfolio.listTenants().subscribe({
      next: (response) => this.tenants.set(response.tenants),
      error: () => undefined,
    });
  }

  reload(): void {
    this.loading.set(true);
    const filter = this.filter();
    const statusParam = filter === 'open' || filter === 'all' ? undefined : filter;

    this.maintenance.list(statusParam).subscribe({
      next: (response) => {
        const rows =
          filter === 'open'
            ? response.requests.filter(
                (row) => row.status === 'queued' || row.status === 'in_progress',
              )
            : response.requests;
        this.requests.set(rows);
        this.openCount.set(response.open_count);
        this.loading.set(false);
      },
      error: (err) => {
        this.notifyError(err);
        this.loading.set(false);
      },
    });
  }

  setFilter(status: FilterStatus): void {
    this.filter.set(status);
    this.reload();
  }

  openCreate(): void {
    this.selected.set(null);
    this.form.reset({
      property_id: '',
      tenant_id: '',
      title: '',
      description: '',
      priority: 'medium',
      status: 'queued',
    });
    this.panel.set('create');
  }

  openEdit(row: MaintenanceRequestRecord): void {
    this.selected.set(row);
    this.form.reset({
      property_id: String(row.property?.id ?? ''),
      tenant_id: row.tenant ? String(row.tenant.id) : '',
      title: row.title,
      description: row.description ?? '',
      priority: row.priority,
      status: row.status,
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

    const value = this.form.getRawValue();
    const payload = {
      property_id: Number(value.property_id),
      tenant_id: value.tenant_id ? Number(value.tenant_id) : null,
      title: value.title.trim(),
      description: value.description.trim() || null,
      priority: value.priority,
      status: value.status,
    };

    this.saving.set(true);
    const selected = this.selected();
    const request$ = selected
      ? this.maintenance.update(selected.id, payload)
      : this.maintenance.create(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(selected ? 'Request updated.' : 'Request created.');
        this.closePanel();
        this.reload();
      },
      error: (err) => {
        this.saving.set(false);
        this.notifyError(err);
      },
    });
  }

  async setStatus(row: MaintenanceRequestRecord, status: MaintenanceStatus): Promise<void> {
    this.maintenance.update(row.id, { status }).subscribe({
      next: () => {
        this.toast.success(`Marked as ${this.statusLabel(status).toLowerCase()}.`);
        this.reload();
      },
      error: (err) => this.notifyError(err),
    });
  }

  async deleteRequest(row: MaintenanceRequestRecord): Promise<void> {
    const ok = await this.confirm.open({
      title: 'Delete request',
      body: `Delete “${row.title}”? This cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) {
      return;
    }

    this.maintenance.remove(row.id).subscribe({
      next: () => {
        this.toast.success('Request deleted.');
        this.reload();
      },
      error: (err) => this.notifyError(err),
    });
  }

  statusLabel(status: string): string {
    const label = status.replace(/_/g, ' ');
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  /** How far along the tracker a request is: 0 queued, 1 in progress, 2 done. */
  stepIndex(status: MaintenanceStatus): number {
    return status === 'in_progress' ? 1 : status === 'done' ? 2 : 0;
  }

  setPriority(priority: MaintenancePriority): void {
    this.form.controls.priority.setValue(priority);
    this.form.controls.priority.markAsDirty();
  }

  /** Short relative time, e.g. "Today", "3 days ago" or "12 Oct". */
  ago(iso: string | undefined): string {
    if (!iso) {
      return '';
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);
    const days = Math.round((today.getTime() - day.getTime()) / 86_400_000);
    if (days <= 0) {
      return 'Today';
    }
    if (days === 1) {
      return 'Yesterday';
    }
    if (days < 14) {
      return `${days} days ago`;
    }
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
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
