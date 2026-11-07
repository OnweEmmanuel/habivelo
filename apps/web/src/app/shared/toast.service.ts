import { Injectable, signal } from '@angular/core';

export type ToastTone = 'success' | 'warning' | 'danger' | 'info';

export interface ToastOptions {
  durationMs?: number;
}

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  message: string;
  leaving: boolean;
  /** How long it stays up, so the host can draw a countdown bar. */
  durationMs: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly itemsSignal = signal<ToastMessage[]>([]);

  readonly items = this.itemsSignal.asReadonly();

  success(message: string, options?: ToastOptions): void {
    this.push('success', message, options);
  }

  warning(message: string, options?: ToastOptions): void {
    this.push('warning', message, options);
  }

  danger(message: string, options?: ToastOptions): void {
    this.push('danger', message, options);
  }

  info(message: string, options?: ToastOptions): void {
    this.push('info', message, options);
  }

  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }

    this.itemsSignal.update((items) =>
      items.map((item) => (item.id === id ? { ...item, leaving: true } : item)),
    );

    setTimeout(() => {
      this.itemsSignal.update((items) => items.filter((item) => item.id !== id));
    }, 220);
  }

  private push(tone: ToastTone, message: string, options?: ToastOptions): void {
    const text = message.trim();
    if (!text) {
      return;
    }

    const id = this.nextId++;
    const durationMs = options?.durationMs ?? (tone === 'danger' ? 5600 : 4200);

    this.itemsSignal.update((items) => [
      ...items,
      { id, tone, message: text, leaving: false, durationMs },
    ]);

    const timer = setTimeout(() => this.dismiss(id), durationMs);
    this.timers.set(id, timer);
  }
}
