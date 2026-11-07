import { Component, HostListener, inject } from '@angular/core';
import { faCircleCheck, faTriangleExclamation, faXmark } from '@fortawesome/free-solid-svg-icons';

import { ConfirmService } from './confirm.service';
import { FaIcon } from './fa-icon';

@Component({
  selector: 'app-confirm-dialog',
  imports: [FaIcon],
  template: `
    @if (confirm.request(); as dialog) {
      <div class="hv-modal confirm-root" role="presentation">
        <button
          type="button"
          class="hv-modal-backdrop"
          aria-label="Dismiss confirmation"
          (click)="confirm.cancel()"
        ></button>
        <div
          class="hv-modal-dialog confirm-dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-body"
        >
          <div class="hv-modal-head">
            <span class="hv-ico" [class.red]="dialog.tone === 'danger'">
              <app-fa [icon]="dialog.tone === 'danger' ? icons.warn : icons.ok" />
            </span>
            <button type="button" class="hv-icon-btn" aria-label="Close" (click)="confirm.cancel()">
              <app-fa [icon]="icons.close" />
            </button>
          </div>
          <div class="confirm-text">
            <h2 id="confirm-title">{{ dialog.title }}</h2>
            <p id="confirm-body">{{ dialog.body }}</p>
          </div>
          <div class="hv-modal-actions">
            <button type="button" class="hv-btn hv-btn-primary" (click)="confirm.accept()">
              {{ dialog.confirmLabel }}
            </button>
            <button type="button" class="hv-btn hv-btn-secondary" (click)="confirm.cancel()">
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
  protected readonly icons = { ok: faCircleCheck, warn: faTriangleExclamation, close: faXmark };

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirm.isOpen()) {
      this.confirm.cancel();
    }
  }
}
