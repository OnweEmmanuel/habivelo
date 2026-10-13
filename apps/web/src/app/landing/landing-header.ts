import { DOCUMENT } from '@angular/common';
import {
  Component,
  HostListener,
  OnDestroy,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing-header',
  imports: [RouterLink],
  templateUrl: './landing-header.html',
  styleUrl: './landing-header.scss',
})
export class LandingHeader implements OnDestroy {
  private readonly document = inject(DOCUMENT);

  protected readonly scrolled = signal(false);
  protected readonly menuOpen = signal(false);

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.scrolled.set(window.scrollY > 12);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.menuOpen()) {
      this.closeMenu();
    }
  }

  ngOnDestroy(): void {
    this.document.body.style.overflow = '';
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => {
      const next = !open;
      this.document.body.style.overflow = next ? 'hidden' : '';
      return next;
    });
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
    this.document.body.style.overflow = '';
  }

  protected scrollTo(fragment: string, event: Event): void {
    event.preventDefault();
    this.closeMenu();
    const target = this.document.getElementById(fragment);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target?.focus({ preventScroll: true });
  }
}
