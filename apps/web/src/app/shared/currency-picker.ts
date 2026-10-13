import {
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { CurrencyMeta } from '../core/currency.service';
import { Icon } from './icons';

@Component({
  selector: 'app-currency-picker',
  imports: [Icon],
  templateUrl: './currency-picker.html',
  styleUrl: './currency-picker.scss',
})
export class CurrencyPicker {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly currencies = input.required<CurrencyMeta[]>();
  readonly value = input.required<string>();
  readonly currencyChange = output<string>();

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly open = signal(false);
  readonly query = signal('');
  readonly activeIndex = signal(0);

  readonly selected = computed(() => {
    const code = this.value();
    return (
      this.currencies().find((item) => item.code === code) ?? {
        code,
        symbol: code,
        name: code,
      }
    );
  });

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.currencies();
    if (!q) {
      return list;
    }
    return list.filter(
      (item) =>
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.symbol.toLowerCase().includes(q),
    );
  });

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.open()) {
      return;
    }
    const target = event.target as Node | null;
    if (target && !this.host.nativeElement.contains(target)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) {
      this.close();
    }
  }

  toggle(): void {
    if (this.open()) {
      this.close();
      return;
    }
    this.open.set(true);
    this.query.set('');
    this.activeIndex.set(0);
    queueMicrotask(() => this.searchInput()?.nativeElement.focus());
  }

  close(): void {
    this.open.set(false);
    this.query.set('');
    this.activeIndex.set(0);
  }

  onQueryInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.activeIndex.set(0);
  }

  onTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!this.open()) {
        this.toggle();
      }
    }
  }

  onListKeydown(event: KeyboardEvent): void {
    const items = this.filtered();
    if (!items.length) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.activeIndex.update((index) => (index + 1) % items.length);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeIndex.update((index) => (index - 1 + items.length) % items.length);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const item = items[this.activeIndex()];
      if (item) {
        this.choose(item.code);
      }
    }
  }

  choose(code: string): void {
    this.currencyChange.emit(code);
    this.close();
  }

  optionId(index: number): string {
    return `currency-option-${index}`;
  }
}
