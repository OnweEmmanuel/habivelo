import { Signal, computed, signal } from '@angular/core';

export const TABLE_PAGE_SIZE = 25;

/**
 * Search and paging for a client-side table. `text` returns what a row can be found by.
 * Searching resets to the first page; the page is clamped if rows disappear.
 */
export function createTableState<T>(rows: Signal<T[]>, text: (row: T) => string) {
  const query = signal('');
  const pageIndex = signal(0);

  const filtered = computed(() => {
    const q = query().trim().toLowerCase();
    return q ? rows().filter((row) => text(row).toLowerCase().includes(q)) : rows();
  });

  const pageCount = computed(() => Math.max(1, Math.ceil(filtered().length / TABLE_PAGE_SIZE)));
  const page = computed(() => Math.min(pageIndex(), pageCount() - 1));

  const visible = computed(() =>
    filtered().slice(page() * TABLE_PAGE_SIZE, (page() + 1) * TABLE_PAGE_SIZE),
  );

  /** e.g. "26–50 of 1,204" */
  const rangeLabel = computed(() => {
    const total = filtered().length;
    if (total === 0) {
      return '0 results';
    }
    const from = page() * TABLE_PAGE_SIZE + 1;
    const to = Math.min(total, from + TABLE_PAGE_SIZE - 1);
    return `${from.toLocaleString()}–${to.toLocaleString()} of ${total.toLocaleString()}`;
  });

  return {
    query,
    filtered,
    visible,
    page,
    pageCount,
    rangeLabel,
    search(value: string): void {
      query.set(value);
      pageIndex.set(0);
    },
    next(): void {
      pageIndex.set(Math.min(page() + 1, pageCount() - 1));
    },
    prev(): void {
      pageIndex.set(Math.max(page() - 1, 0));
    },
  };
}
