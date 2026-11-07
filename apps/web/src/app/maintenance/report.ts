import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  faBookmark,
  faCircleCheck,
  faHouse,
  faLocationDot,
  faPaperPlane,
  faScrewdriverWrench,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';

import { AuthService } from '../core/auth.service';
import {
  MaintenancePriority,
  MaintenanceService,
  MaintenanceStatus,
  PublicMaintenanceContext,
} from '../core/maintenance.service';
import { FaIcon } from '../shared/fa-icon';

/**
 * The page a tenant opens from their personal repair link. No account needed: the link itself
 * identifies them. Built for phones first, since that's where the link usually gets opened.
 */
@Component({
  selector: 'app-maintenance-report',
  imports: [ReactiveFormsModule, RouterLink, FaIcon],
  templateUrl: './report.html',
  styleUrl: './report.scss',
})
export class MaintenanceReport implements OnInit {
  private readonly title = inject(Title);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly maintenance = inject(MaintenanceService);
  private readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly submitting = signal(false);
  /** Title of the request just sent, shown in the confirmation. */
  readonly justSent = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly context = signal<PublicMaintenanceContext | null>(null);

  protected readonly icons = {
    bookmark: faBookmark,
    done: faCircleCheck,
    home: faHouse,
    pin: faLocationDot,
    send: faPaperPlane,
    wrench: faScrewdriverWrench,
    warn: faTriangleExclamation,
  };

  readonly urgency: { id: MaintenancePriority; label: string; hint: string }[] = [
    { id: 'low', label: 'Can wait', hint: 'Small and not getting worse' },
    { id: 'medium', label: 'Soon', hint: 'Needs fixing this week' },
    { id: 'high', label: 'Urgent', hint: 'Safety, flooding, no power or water' },
  ];

  readonly steps: { id: MaintenanceStatus; label: string }[] = [
    { id: 'queued', label: 'Sent' },
    { id: 'in_progress', label: 'Being fixed' },
    { id: 'done', label: 'Fixed' },
  ];

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(255)]],
    description: ['', Validators.maxLength(5000)],
    priority: ['medium' as MaintenancePriority, Validators.required],
  });

  private token = '';

  constructor() {
    const document = inject(DOCUMENT);
    document.body.classList.add('hv-page');
    inject(DestroyRef).onDestroy(() => document.body.classList.remove('hv-page'));
  }

  ngOnInit(): void {
    this.title.setTitle('Report a repair | Habivelo');
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    if (!this.token) {
      this.error.set('This repair link is incomplete. Ask your landlord to send it again.');
      this.loading.set(false);
      return;
    }
    this.load();
  }

  firstName(name: string): string {
    return name.trim().split(/\s+/)[0] || name;
  }

  setPriority(priority: MaintenancePriority): void {
    this.form.controls.priority.setValue(priority);
  }

  stepIndex(status: MaintenanceStatus): number {
    return status === 'in_progress' ? 1 : status === 'done' ? 2 : 0;
  }

  /** "Today", "Yesterday", "3 days ago" or a date. */
  when(iso: string | null): string {
    if (!iso) {
      return '';
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((start(new Date()) - start(date)) / 86_400_000);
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

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting() || !this.context()?.can_submit) {
      return;
    }

    const value = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);

    this.maintenance
      .publicSubmit(this.token, {
        title: value.title.trim(),
        description: value.description.trim() || null,
        priority: value.priority,
      })
      .subscribe({
        next: () => {
          this.justSent.set(value.title.trim());
          this.submitting.set(false);
          this.form.reset({ title: '', description: '', priority: 'medium' });
          // Refresh so the new request shows in "Your requests" straight away.
          this.load(false);
        },
        error: (err) => {
          this.error.set(this.auth.extractErrorMessage(err, "We couldn't send that. Try again."));
          this.submitting.set(false);
        },
      });
  }

  reportAnother(): void {
    this.justSent.set(null);
  }

  private load(showSpinner = true): void {
    if (showSpinner) {
      this.loading.set(true);
    }
    this.maintenance.publicContext(this.token).subscribe({
      next: (context) => {
        this.context.set(context);
        this.loading.set(false);
      },
      error: () => {
        if (!this.context()) {
          this.error.set('This repair link is no longer active. Ask your landlord for a new one.');
        }
        this.loading.set(false);
      },
    });
  }
}
