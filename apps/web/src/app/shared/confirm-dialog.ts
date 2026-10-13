import { Component, HostListener, inject } from '@angular/core';

import { ConfirmService } from './confirm.service';
import { Icon } from './icons';

@Component({
  selector: 'app-confirm-dialog',
  imports: [Icon],
  template: `
    @if (confirm.request(); as dialog) {
      <div class="modal-root confirm-root" role="presentation">
        <button
          type="button"
          class="modal-backdrop"
          aria-label="Dismiss confirmation"
          (click)="confirm.cancel()"
        ></button>
        <div
          class="modal-dialog confirm-dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-body"
        >
          <div class="modal-head">
            <h2 id="confirm-title" class="font-display">{{ dialog.title }}</h2>
            <button
              type="button"
              class="icon-btn tone-edit"
              aria-label="Close"
              data-tooltip="Close"
              (click)="confirm.cancel()"
            >
              <app-icon name="close" [size]="16" />
            </button>
          </div>
          <p id="confirm-body" class="modal-lead">{{ dialog.body }}</p>
          <div class="form-actions">
            <button
              type="button"
              class="btn"
              [class.btn-danger]="dialog.tone === 'danger'"
              [class.btn-primary]="dialog.tone !== 'danger'"
              (click)="confirm.accept()"
            >
              {{ dialog.confirmLabel }}
            </button>
            <button type="button" class="btn btn-secondary" (click)="confirm.cancel()">
              {{ dialog.cancelLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styleUrl: './confirm-dialog.scss',
})
export class ConfirmDialog {
  protected readonly confirm = inject(ConfirmService);

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirm.isOpen()) {
      this.confirm.cancel();
    }
  }
}
