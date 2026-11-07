import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { faAsterisk } from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../shared/fa-icon';
import { LandingHeader } from './landing-header';
import type { LandingMotion } from './landing-motion';
import { LandingCta } from './sections/landing-cta';
import { LandingFaq } from './sections/landing-faq';
import { LandingFeatures } from './sections/landing-features';
import { LandingFooter } from './sections/landing-footer';
import { LandingHero } from './sections/landing-hero';
import { LandingPricing } from './sections/landing-pricing';
import { LandingSteps } from './sections/landing-steps';
import { LandingStory } from './sections/landing-story';

const NAV_SECTIONS = ['features', 'how', 'pricing', 'faq'] as const;

@Component({
  selector: 'app-landing',
  imports: [
    FaIcon,
    LandingHeader,
    LandingHero,
    LandingStory,
    LandingFeatures,
    LandingSteps,
    LandingPricing,
    LandingFaq,
    LandingCta,
    LandingFooter,
  ],
  templateUrl: './landing.html',
  styleUrl: './landing.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Landing implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');

  private motion: LandingMotion | null = null;

  protected readonly navSolid = signal(false);
  protected readonly activeSection = signal<string | null>(null);
  protected readonly asterisk = faAsterisk;
  protected readonly tickerItems = [
    'Rent tracked',
    'Reminders sent',
    'Repairs logged',
    'Leases renewed',
  ];
  protected readonly lineWords = 'Fewer awkward rent conversations. More months that close'.split(
    ' ',
  );
  protected readonly lineRedWords = ['in', 'full.'];

  constructor() {
    afterNextRender(() => this.start());
  }

  ngOnInit(): void {
    this.title.setTitle('Habivelo | Rent tracking for independent landlords');
    this.meta.updateTag({
      name: 'description',
      content:
        'Habivelo tracks every lease, payment and repair for independent landlords, and emails tenants a reminder before rent is due. Free for your first property.',
    });
  }

  protected scrollToSection(id: string): void {
    const target = id === 'top' ? null : this.document.getElementById(id);
    if (this.motion) {
      this.motion.scrollTo(target ?? 'top');
    } else if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    target?.focus({ preventScroll: true });
  }

  protected onMenuToggled(open: boolean): void {
    this.motion?.setPaused(open);
  }

  private start(): void {
    const body = this.document.body;
    body.classList.add('hv-page');
    const observers = this.observeSections();
    let destroyed = false;

    // GSAP and Lenis load in their own chunk, so the page paints first and other routes never pay for them.
    void import('./landing-motion')
      .then(({ setupLandingMotion }) => {
        if (!destroyed) {
          this.motion = setupLandingMotion(this.root().nativeElement);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        const fragment = this.route.snapshot.fragment;
        if (fragment && !destroyed) {
          setTimeout(() => this.scrollToSection(fragment), 50);
        }
      });

    this.destroyRef.onDestroy(() => {
      destroyed = true;
      observers.forEach((observer) => observer.disconnect());
      this.motion?.destroy();
      this.motion = null;
      body.classList.remove('hv-page');
      body.style.overflow = '';
    });
  }

  private observeSections(): IntersectionObserver[] {
    if (typeof IntersectionObserver === 'undefined') {
      return [];
    }
    const root = this.root().nativeElement;

    // Solid nav once the hero kicker has passed under it.
    const kicker = root.querySelector('.kicker');
    const navObserver = new IntersectionObserver(
      ([entry]) => this.navSolid.set(!entry.isIntersecting),
      { rootMargin: '-90px 0px 0px 0px' },
    );
    if (kicker) {
      navObserver.observe(kicker);
    }

    // Current nav item follows the section in the middle of the screen.
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            this.activeSection.set((NAV_SECTIONS as readonly string[]).includes(id) ? id : null);
          }
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    root.querySelectorAll('main > [id]').forEach((section) => sectionObserver.observe(section));

    return [navObserver, sectionObserver];
  }
}
