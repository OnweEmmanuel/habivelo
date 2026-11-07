import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import {
  faCopy,
  faEnvelope,
  faPrint,
  faScrewdriverWrench,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';

import { TenantRecord } from '../core/portfolio.service';
import { FaIcon } from './fa-icon';
import { ToastService } from './toast.service';

/**
 * Ways for a landlord to hand a tenant their personal repair link: WhatsApp, email, copy,
 * or a printed QR card to leave in the home. Nothing here sends anything from our servers.
 */
@Component({
  selector: 'app-share-repair-link',
  imports: [FaIcon],
  template: `
    <div class="hv-modal" role="presentation">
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
        aria-labelledby="share-title"
      >
        <div class="hv-modal-head">
          <div>
            <span class="hv-label">{{ tenant().name }}</span>
            <h2 id="share-title">Share repair link</h2>
            <p>
              Their own page for reporting repairs and checking progress. No account or app needed.
            </p>
          </div>
          <button type="button" class="hv-icon-btn" aria-label="Close" (click)="closed.emit()">
            <app-fa [icon]="icons.close" />
          </button>
        </div>

        <div class="share-body">
          <div class="share-main">
            <label class="hv-field-label" for="repair-link">Their link</label>
            <div class="link-row">
              <input
                id="repair-link"
                class="hv-input"
                type="text"
                readonly
                [value]="url()"
                (focus)="$any($event.target).select()"
              />
              <button type="button" class="hv-btn hv-btn-secondary" (click)="copy()">
                <app-fa [icon]="icons.copy" /> Copy
              </button>
            </div>

            <div class="ways">
              <a
                class="way"
                [href]="whatsappHref()"
                target="_blank"
                rel="noopener"
                data-way="whatsapp"
              >
                <span class="way-ico"><app-fa [icon]="icons.whatsapp" /></span>
                <span>
                  <b>WhatsApp</b>
                  <small>{{
                    phoneDigits()
                      ? 'Opens a chat with ' + firstName()
                      : 'Pick the chat to send it to'
                  }}</small>
                </span>
              </a>
              <a class="way" [href]="mailHref()" data-way="email">
                <span class="way-ico"><app-fa [icon]="icons.email" /></span>
                <span>
                  <b>Email</b>
                  <small>Opens your mail app, ready to send</small>
                </span>
              </a>
              <button
                type="button"
                class="way"
                data-way="print"
                [disabled]="!qr()"
                (click)="print()"
              >
                <span class="way-ico"><app-fa [icon]="icons.print" /></span>
                <span>
                  <b>Print a QR card</b>
                  <small>Leave it in the flat. They scan to report</small>
                </span>
              </button>
            </div>
          </div>

          <figure class="qr">
            @if (qr(); as src) {
              <img
                [src]="src"
                width="168"
                height="168"
                [alt]="'QR code for ' + tenant().name + ' repair link'"
              />
            } @else {
              <div class="hv-skeleton qr-sk"></div>
            }
            <figcaption>Scan to report a repair</figcaption>
          </figure>
        </div>
      </div>
    </div>
  `,
  styles: `
    .share-body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 24px;
      align-items: start;
    }

    .share-main {
      display: grid;
      gap: 10px;
      min-width: 0;
    }

    .link-row {
      display: flex;
      gap: 8px;

      .hv-input {
        min-width: 0;
        font-size: 0.8125rem;
        color: var(--hv-ice-muted);
      }
    }

    .ways {
      display: grid;
      gap: 8px;
      margin-top: 8px;
    }

    .way {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 12px 14px;
      border: 1px solid var(--hv-line);
      border-radius: var(--hv-radius-lg);
      background: var(--hv-raised);
      color: var(--hv-ice);
      font: inherit;
      text-align: left;
      text-decoration: none;
      cursor: pointer;
      transition:
        border-color 300ms var(--hv-ease),
        background-color 300ms var(--hv-ease);

      &:hover:not(:disabled) {
        border-color: var(--hv-line-strong);
        background: var(--hv-card);
      }

      &:disabled {
        opacity: 0.5;
        cursor: progress;
      }

      > span:last-child {
        display: grid;
        line-height: 1.35;
      }

      small {
        font-size: 0.8125rem;
        color: var(--hv-ice-muted);
      }
    }

    .way-ico {
      display: grid;
      flex: none;
      place-items: center;
      width: 38px;
      height: 38px;
      border-radius: var(--hv-radius);
      background: var(--hv-card);
      font-size: 16px;
    }

    [data-way='whatsapp'] .way-ico {
      background: rgb(37 211 102 / 0.14);
      color: #25d366;
    }

    .qr {
      display: grid;
      justify-items: center;
      gap: 8px;
      margin: 0;
      padding: 14px;
      border-radius: var(--hv-radius-lg);
      background: #fff;
      color: #111217;

      img {
        display: block;
        image-rendering: pixelated;
      }

      figcaption {
        font-size: 0.75rem;
        font-weight: 700;
      }
    }

    .qr-sk {
      width: 168px;
      height: 168px;
      border-radius: 8px;
    }

    @media (max-width: 640px) {
      .share-body {
        grid-template-columns: minmax(0, 1fr);
      }

      .qr {
        justify-self: center;
      }
    }
  `,
})
export class ShareRepairLink implements OnInit {
  private readonly toast = inject(ToastService);

  readonly tenant = input.required<TenantRecord>();
  readonly closed = output<void>();

  protected readonly icons = {
    copy: faCopy,
    email: faEnvelope,
    print: faPrint,
    wrench: faScrewdriverWrench,
    whatsapp: faWhatsapp,
    close: faXmark,
  };

  /** QR code as an image data URL, built once the dialog opens. */
  protected readonly qr = signal<string | null>(null);

  protected readonly url = computed(() => this.tenant().request_url ?? '');

  protected readonly firstName = computed(
    () => this.tenant().name.trim().split(/\s+/)[0] || this.tenant().name,
  );

  private readonly home = computed(() => this.tenant().active_property?.name ?? 'your home');

  /** The message that goes with the link, in plain words a tenant will understand. */
  protected readonly message = computed(
    () =>
      `Hi ${this.firstName()}, here's your personal link for reporting repairs at ${this.home()}: ${this.url()}\n\n` +
      `Open it any time something needs fixing. You can also see how each repair is going there. ` +
      `It's just for you, so it's worth bookmarking.`,
  );

  /**
   * WhatsApp needs an international number. A number saved with a leading "+" works directly;
   * anything else opens WhatsApp's chat picker with the message ready.
   */
  protected readonly phoneDigits = computed(() => {
    const phone = this.tenant().phone?.trim() ?? '';
    return phone.startsWith('+') ? phone.replace(/\D/g, '') : '';
  });

  protected readonly whatsappHref = computed(() => {
    const text = encodeURIComponent(this.message());
    const to = this.phoneDigits();
    return to ? `https://wa.me/${to}?text=${text}` : `https://wa.me/?text=${text}`;
  });

  protected readonly mailHref = computed(() => {
    const subject = encodeURIComponent(`Reporting repairs at ${this.home()}`);
    const body = encodeURIComponent(this.message());
    return `mailto:${this.tenant().email ?? ''}?subject=${subject}&body=${body}`;
  });

  ngOnInit(): void {
    // Loaded only when someone opens this dialog, so it never weighs down other pages.
    void import('qrcode-generator').then(({ default: qrcode }) => {
      const code = qrcode(0, 'M');
      code.addData(this.url());
      code.make();
      this.qr.set(code.createDataURL(6, 2));
    });
  }

  async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.url());
      this.toast.success(`Repair link for ${this.tenant().name} copied.`);
    } catch {
      this.toast.danger('Unable to copy from this browser. Select the link and copy it instead.');
    }
  }

  /** Opens a print-ready card with the QR code and simple instructions. */
  print(): void {
    const src = this.qr();
    if (!src) {
      return;
    }
    const win = window.open('', '_blank', 'width=520,height=720');
    if (!win) {
      this.toast.warning('Allow pop-ups for this site to print the card.');
      return;
    }
    const esc = (s: string) =>
      s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    win.document.write(`<!doctype html>
<html><head><meta charset="utf-8"><title>Report a repair</title>
<style>
  @page { margin: 12mm; }
  body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #111217; margin: 0; }
  .card { max-width: 90mm; margin: 0 auto; padding: 10mm 8mm; border: 2px solid #111217; border-radius: 6mm; text-align: center; }
  .tag { display: inline-block; padding: 1.5mm 3mm; border-radius: 1.5mm; background: #ef233c; color: #fff; font-weight: 800; font-size: 9pt; letter-spacing: .08em; text-transform: uppercase; }
  h1 { margin: 5mm 0 2mm; font-size: 22pt; line-height: 1; text-transform: uppercase; letter-spacing: -.02em; }
  p { margin: 0 0 4mm; font-size: 11pt; }
  img { width: 52mm; height: 52mm; image-rendering: pixelated; }
  .home { margin-top: 3mm; font-weight: 700; }
  .small { margin-top: 4mm; font-size: 8pt; color: #555; word-break: break-all; }
</style></head><body>
<div class="card">
  <span class="tag">Habivelo</span>
  <h1>Something broken?</h1>
  <p>Scan with your phone camera to report a repair to your landlord.</p>
  <img src="${src}" alt="QR code">
  <p class="home">${esc(this.home())}</p>
  <p class="small">${esc(this.url())}</p>
</div>
<script>window.onload = () => { window.print(); };</script>
</body></html>`);
    win.document.close();
  }
}
