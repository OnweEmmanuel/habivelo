import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { faArrowRight } from '@fortawesome/free-solid-svg-icons';

import { LandingHeader } from '../landing/landing-header';
import { LandingFooter } from '../landing/sections/landing-footer';
import { FaIcon } from '../shared/fa-icon';

interface TocEntry {
  readonly id: string;
  readonly label: string;
}

/**
 * Shared frame for legal documents: header, title block, a contents list built from the
 * document's own `<h2>` headings, and the footer. Pages project their text into it.
 */
@Component({
  selector: 'app-legal-layout',
  imports: [LandingHeader, LandingFooter, RouterLink, FaIcon],
  templateUrl: './legal-layout.html',
  styleUrl: './legal-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalLayout {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);

  /** First word(s) of the title, set solid. */
  readonly titleLead = input.required<string>();
  /** Last word of the title, set in outline. */
  readonly titleTail = input.required<string>();
  readonly updated = input.required<string>();
  readonly related = input.required<{ readonly label: string; readonly path: string }>();

  protected readonly toc = signal<readonly TocEntry[]>([]);
  protected readonly active = signal<string | null>(null);
  protected readonly arrow = faArrowRight;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const body = this.document.body;
      body.classList.add('hv-page');
      const observer = this.buildToc();
      destroyRef.onDestroy(() => {
        observer?.disconnect();
        body.classList.remove('hv-page');
      });
    });
  }

  protected jump(id: string, event: Event): void {
    event.preventDefault();
    const target = this.document.getElementById(id);
    if (!target) {
      return;
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    target.focus({ preventScroll: true });
    this.active.set(id);
  }

  private buildToc(): IntersectionObserver | null {
    const headings = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLHeadingElement>('.doc h2'),
    );
    const used = new Set<string>();
    const entries = headings.map((heading) => {
      const label = heading.textContent?.trim() ?? '';
      let id = heading.id || slugify(label);
      while (used.has(id)) {
        id = `${id}-x`;
      }
      used.add(id);
      heading.id = id;
      heading.tabIndex = -1;
      return { id, label };
    });
    this.toc.set(entries);

    if (typeof IntersectionObserver === 'undefined') {
      return null;
    }
    // Highlight the section whose heading most recently crossed the upper part of the screen.
    const observer = new IntersectionObserver(
      (records) => {
        for (const record of records) {
          if (record.isIntersecting) {
            this.active.set(record.target.id);
          }
        }
      },
      { rootMargin: '-15% 0px -70% 0px' },
    );
    headings.forEach((heading) => observer.observe(heading));
    return observer;
  }
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'section'
  );
}
