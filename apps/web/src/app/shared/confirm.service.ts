import { Injectable, signal } from '@angular/core';

export type ConfirmTone = 'default' | 'danger';

export interface ConfirmOptions {
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
}

export type ConfirmRequest = Required<ConfirmOptions>;

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly requestSignal = signal<ConfirmRequest | null>(null);
  private resolver: ((value: boolean) => void) | null = null;

  readonly request = this.requestSignal.asReadonly();

  isOpen(): boolean {
    return this.requestSignal() !== null;
  }

  open(options: ConfirmOptions): Promise<boolean> {
    if (this.resolver) {
      this.resolver(false);
      this.resolver = null;
    }

    const request: ConfirmRequest = {
      title: options.title,
      body: options.body,
      confirmLabel: options.confirmLabel ?? 'Confirm',
      cancelLabel: options.cancelLabel ?? 'Cancel',
      tone: options.tone ?? 'default',
    };

    this.requestSignal.set(request);

    return new Promise<boolean>((resolve) => {
      this.resolver = resolve;
    });
  }

  accept(): void {
    // Defer so other Escape handlers still see isOpen() in the same event turn.
    void Promise.resolve().then(() => this.finish(true));
  }

  cancel(): void {
    void Promise.resolve().then(() => this.finish(false));
  }

  private finish(value: boolean): void {
    if (!this.resolver && this.requestSignal() === null) {
      return;
    }

    this.requestSignal.set(null);
    const resolve = this.resolver;
    this.resolver = null;
    resolve?.(value);
  }
}
