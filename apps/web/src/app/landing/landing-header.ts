import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { faArrowRight, faHouseChimney } from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../shared/fa-icon';

export interface LandingNavLink {
  readonly id: string;
  readonly label: string;
}

@Component({
  selector: 'app-landing-header',
  imports: [RouterLink, FaIcon],
  templateUrl: './landing-header.html',
  styleUrl: './landing-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingHeader {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  /** True once the hero has scrolled under the bar, so it gets a solid backing. */
  readonly solid = input(false);
  /** Section id currently in view, marked as the current nav item. */
  readonly active = input<string | null>(null);

  /** Emitted on the landing page so it can smooth scroll. Elsewhere the header navigates home. */
  readonly sectionSelected = output<string>();
  readonly menuToggled = output<boolean>();

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.document.body.style.overflow = ''));
  }

  protected readonly menuOpen = signal(false);
  protected readonly links: readonly LandingNavLink[] = [
    { id: 'features', label: 'Features' },
    { id: 'how', label: 'How it works' },
    { id: 'pricing', label: 'Pricing' },
    { id: 'faq', label: 'FAQ' },
  ];
  protected readonly icons = { home: faHouseChimney, arrow: faArrowRight };

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.menuOpen()) {
      this.setMenu(false);
    }
  }

  protected toggleMenu(): void {
    this.setMenu(!this.menuOpen());
  }

  protected select(id: string, event: Event): void {
    event.preventDefault();
    this.setMenu(false);
    goToLandingSection(this.router, id, () => this.sectionSelected.emit(id));
  }

  protected closeMenu(): void {
    this.setMenu(false);
  }

  private setMenu(open: boolean): void {
    if (this.menuOpen() === open) {
      return;
    }
    this.menuOpen.set(open);
    this.document.body.style.overflow = open ? 'hidden' : '';
    this.menuToggled.emit(open);
  }
}

/** On the landing page, run `onLanding` (smooth scroll). Anywhere else, go home to that section. */
export function goToLandingSection(router: Router, id: string, onLanding: () => void): void {
  const path = router.url.split(/[?#]/)[0];
  if (path === '/' || path === '') {
    onLanding();
    return;
  }
  void router.navigate(['/'], id === 'top' ? {} : { fragment: id });
}
