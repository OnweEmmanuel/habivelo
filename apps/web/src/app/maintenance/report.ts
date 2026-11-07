import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import {
  MaintenancePriority,
  MaintenanceService,
  PublicMaintenanceContext,
} from '../core/maintenance.service';

@Component({
  selector: 'app-maintenance-report',
  imports: [ReactiveFormsModule, RouterLink],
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
  readonly submitted = signal(false);
  readonly error = signal<string | null>(null);
  readonly context = signal<PublicMaintenanceContext | null>(null);
  readonly successMessage = signal('Request submitted.');

  private token = '';

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(255)]],
    description: [''],
    priority: ['medium' as MaintenancePriority, Validators.required],
  });

  ngOnInit(): void {
    this.title.setTitle('Report an issue | Habivelo');
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    if (!this.token) {
      this.error.set('This report link is invalid.');
      this.loading.set(false);
      return;
    }

    this.maintenance.publicContext(this.token).subscribe({
      next: (context) => {
        this.context.set(context);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('This report link is invalid or no longer available.');
        this.loading.set(false);
      },
    });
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
        next: (response) => {
          this.successMessage.set(response.message);
          this.submitted.set(true);
          this.submitting.set(false);
        },
        error: (err) => {
          this.error.set(this.auth.extractErrorMessage(err, 'Unable to submit your request.'));
          this.submitting.set(false);
        },
      });
  }
}
