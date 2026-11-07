import { Component, inject } from '@angular/core';
import {
  IconDefinition,
  faCircleCheck,
  faCircleExclamation,
  faCircleInfo,
  faTriangleExclamation,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from './fa-icon';
import { ToastService, ToastTone } from './toast.service';

const TONE_ICONS: Record<ToastTone, IconDefinition> = {
  success: faCircleCheck,
  warning: faTriangleExclamation,
  danger: faCircleExclamation,
  info: faCircleInfo,
};

const TONE_TITLES: Record<ToastTone, string> = {
  success: 'Done',
  warning: 'Heads up',
  danger: 'Something went wrong',
  info: 'Note',
};

@Component({
  selector: 'app-toast-host',
  imports: [FaIcon],
  template: `
    <div class="toast-host" aria-live="polite" aria-relevant="additions">
      @for (toast of toastService.items(); track toast.id) {
        <div
          class="toast"
          [attr.data-tone]="toast.tone"
          [class.is-leaving]="toast.leaving"
          [attr.role]="toast.tone === 'danger' || toast.tone === 'warning' ? 'alert' : 'status'"
        >
          <span class="toast-icon" aria-hidden="true">
            <app-fa [icon]="icons[toast.tone]" />
          </span>
          <div class="toast-text">
            <b>{{ titles[toast.tone] }}</b>
            <p>{{ toast.message }}</p>
          </div>
          <button
            type="button"
            class="toast-close"
            aria-label="Dismiss notification"
            (click)="toastService.dismiss(toast.id)"
          >
            <app-fa [icon]="close" />
          </button>
          <span
            class="toast-timer"
            aria-hidden="true"
            [style.animation-duration.ms]="toast.durationMs"
          ></span>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-host {
      position: fixed;
      right: max(16px, env(safe-area-inset-right, 0px));
      bottom: max(16px, env(safe-area-inset-bottom, 0px));
      z-index: 120;
      display: grid;
      gap: 10px;
      width: min(380px, calc(100vw - 32px));
      pointer-events: none;
    }

    .toast {
      --tone: var(--hv-ice);
      --tone-bg: var(--hv-raised);
      position: relative;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 14px;
      padding: 14px 12px 16px 14px;
      overflow: hidden;
      border: 1px solid var(--hv-line-strong);
      border-radius: 22px;
      background: rgb(24 26 33 / 0.94);
      color: var(--hv-ice);
      font-family: var(--hv-body);
      box-shadow: 0 24px 60px -20px rgb(0 0 0 / 0.9);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      pointer-events: auto;
      animation: toast-in 500ms var(--hv-ease) both;
    }

    .toast[data-tone='success'] {
      --tone: var(--hv-paid);
      --tone-bg: var(--hv-paid-bg);
    }

    .toast[data-tone='warning'] {
      --tone: var(--hv-due);
      --tone-bg: var(--hv-due-bg);
    }

    .toast[data-tone='danger'] {
      --tone: var(--hv-red-bright);
      --tone-bg: var(--hv-red-tint);
      border-color: rgb(239 35 60 / 0.45);
    }

    .toast.is-leaving {
      animation: toast-out 220ms var(--hv-ease) forwards;
    }

    .toast-icon {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 14px;
      background: var(--tone-bg);
      color: var(--tone);
      font-size: 17px;
    }

    .toast-text {
      display: grid;
      gap: 2px;
      min-width: 0;
      line-height: 1.4;
    }

    .toast-text b {
      font-family: var(--hv-display);
      font-size: 0.875rem;
      font-weight: 800;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      color: var(--tone);
    }

    .toast-text p {
      margin: 0;
      font-size: 0.9375rem;
      font-weight: 500;
      overflow-wrap: anywhere;
    }

    .toast-close {
      display: grid;
      place-items: center;
      align-self: start;
      width: 30px;
      height: 30px;
      padding: 0;
      border: 0;
      border-radius: var(--hv-radius-sm);
      background: transparent;
      color: var(--hv-ice-muted);
      font-size: 13px;
      cursor: pointer;
      transition:
        background-color 300ms var(--hv-ease),
        color 300ms var(--hv-ease);
    }

    .toast-close:hover {
      background: var(--hv-raised);
      color: var(--hv-ice);
    }

    .toast-timer {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 3px;
      background: var(--tone);
      opacity: 0.7;
      transform-origin: left;
      animation: toast-timer linear forwards;
    }

    .toast:hover .toast-timer {
      animation-play-state: paused;
    }

    @keyframes toast-in {
      from {
        opacity: 0;
        transform: translateY(16px) scale(0.96);
      }
    }

    @keyframes toast-out {
      to {
        opacity: 0;
        transform: translateX(24px);
      }
    }

    @keyframes toast-timer {
      to {
        transform: scaleX(0);
      }
    }

    @media (max-width: 560px) {
      .toast-host {
        right: 16px;
        left: 16px;
        width: auto;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .toast,
      .toast.is-leaving,
      .toast-timer {
        animation: none;
      }
    }
  `,
})
export class ToastHost {
  protected readonly toastService = inject(ToastService);
  protected readonly icons = TONE_ICONS;
  protected readonly titles = TONE_TITLES;
  protected readonly close = faXmark;
}
