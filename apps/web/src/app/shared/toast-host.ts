import { Component, inject } from '@angular/core';

import { Icon } from './icons';
import { ToastService, ToastTone } from './toast.service';

@Component({
  selector: 'app-toast-host',
  imports: [Icon],
  template: `
    <div class="toast-host" aria-live="polite" aria-relevant="additions">
      @for (toast of toastService.items(); track toast.id) {
        <div
          class="toast"
          [class.tone-success]="toast.tone === 'success'"
          [class.tone-warning]="toast.tone === 'warning'"
          [class.tone-danger]="toast.tone === 'danger'"
          [class.tone-info]="toast.tone === 'info'"
          [class.is-leaving]="toast.leaving"
          [attr.role]="toast.tone === 'danger' || toast.tone === 'warning' ? 'alert' : 'status'"
        >
          <span class="toast-icon" aria-hidden="true">
            <app-icon [name]="iconFor(toast.tone)" [size]="16" />
          </span>
          <p class="toast-message">{{ toast.message }}</p>
          <button
            type="button"
            class="toast-close"
            aria-label="Dismiss notification"
            (click)="toastService.dismiss(toast.id)"
          >
            <app-icon name="close" [size]="14" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-host {
      position: fixed;
      top: 1rem;
      right: 1rem;
      z-index: 120;
      display: grid;
      gap: 0.55rem;
      width: min(22.5rem, calc(100vw - 2rem));
      pointer-events: none;
    }

    .toast {
      pointer-events: auto;
      display: grid;
      grid-template-columns: auto 1fr auto;
      gap: 0.55rem;
      align-items: start;
      padding: 0.75rem 0.8rem;
      border: 1px solid var(--color-border);
      border-radius: 0.85rem;
      background: var(--color-surface);
      box-shadow:
        0 1px 0 rgb(255 255 255 / 0.65) inset,
        0 16px 36px -18px rgb(12 26 43 / 0.4);
      animation: toast-in 0.22s ease;
    }

    .toast.is-leaving {
      animation: toast-out 0.2s ease forwards;
    }

    .toast-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.65rem;
      height: 1.65rem;
      border-radius: 0.5rem;
    }

    .toast-message {
      margin: 0.15rem 0 0;
      color: var(--color-text);
      font-size: 0.86rem;
      font-weight: 550;
      line-height: 1.4;
    }

    .toast-close {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.5rem;
      height: 1.5rem;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: 0.45rem;
      background: transparent;
      color: var(--color-text-muted);
      cursor: pointer;
    }

    .toast-close:hover {
      background: rgb(28 25 23 / 0.06);
      color: var(--color-text);
    }

    .tone-success {
      border-color: color-mix(in srgb, var(--color-success) 28%, var(--color-border));
      background: linear-gradient(
        135deg,
        color-mix(in srgb, var(--color-sage) 55%, white),
        var(--color-surface)
      );
    }

    .tone-success .toast-icon {
      color: var(--color-success);
      background: color-mix(in srgb, var(--color-success) 14%, white);
    }

    .tone-warning {
      border-color: color-mix(in srgb, var(--color-warning) 32%, var(--color-border));
      background: linear-gradient(135deg, color-mix(in srgb, #f6e7c4 70%, white), var(--color-surface));
    }

    .tone-warning .toast-icon {
      color: var(--color-warning);
      background: color-mix(in srgb, var(--color-warning) 14%, white);
    }

    .tone-danger {
      border-color: color-mix(in srgb, var(--color-danger) 30%, var(--color-border));
      background: linear-gradient(135deg, color-mix(in srgb, #f3d0d0 55%, white), var(--color-surface));
    }

    .tone-danger .toast-icon {
      color: var(--color-danger);
      background: color-mix(in srgb, var(--color-danger) 12%, white);
    }

    .tone-info {
      border-color: color-mix(in srgb, var(--color-sky-strong) 40%, var(--color-border));
      background: linear-gradient(135deg, color-mix(in srgb, var(--color-sky) 55%, white), var(--color-surface));
    }

    .tone-info .toast-icon {
      color: var(--color-ocean);
      background: color-mix(in srgb, var(--color-sky) 70%, white);
    }

    @keyframes toast-in {
      from {
        opacity: 0;
        transform: translateY(-0.4rem) scale(0.98);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes toast-out {
      to {
        opacity: 0;
        transform: translateY(-0.35rem) scale(0.98);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .toast,
      .toast.is-leaving {
        animation: none;
      }
    }
  `,
})
export class ToastHost {
  protected readonly toastService = inject(ToastService);

  protected iconFor(tone: ToastTone): string {
    switch (tone) {
      case 'success':
        return 'check';
      case 'warning':
        return 'alert';
      case 'danger':
        return 'alert';
      default:
        return 'clock';
    }
  }
}
