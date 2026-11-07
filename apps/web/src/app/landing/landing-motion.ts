import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

export interface LandingMotion {
  /** Smoothly scroll to an element, or to the top for `top`. */
  scrollTo(target: HTMLElement | 'top'): void;
  /** Pause smooth scrolling while an overlay (the mobile menu) is open. */
  setPaused(paused: boolean): void;
  destroy(): void;
}

const EASE = 'expo.out';
const NAV_OFFSET = -88;

/**
 * Wires up every animation on the landing page.
 * Everything renders complete without this: animations only start from a visible resting state,
 * and nothing runs for reduced motion, hidden tabs, or environments without the APIs we need.
 */
export function setupLandingMotion(root: HTMLElement): LandingMotion {
  const fallback: LandingMotion = {
    scrollTo: (target) =>
      target === 'top'
        ? window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
        : target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' }),
    setPaused: () => undefined,
    destroy: () => undefined,
  };

  if (
    prefersReducedMotion() ||
    document.visibilityState !== 'visible' ||
    typeof IntersectionObserver === 'undefined' ||
    typeof SVGPathElement === 'undefined' ||
    !('getTotalLength' in SVGPathElement.prototype)
  ) {
    return fallback;
  }

  gsap.registerPlugin(ScrollTrigger);
  root.classList.add('hv-motion');

  const lenis = new Lenis({ lerp: 0.1 });
  const tick = (time: number): void => lenis.raf(time * 1000);
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  const cleanups: (() => void)[] = [];
  const q = <T extends Element = HTMLElement>(selector: string): T[] =>
    Array.from(root.querySelectorAll<T>(selector));
  const one = <T extends Element = HTMLElement>(selector: string): T | null =>
    root.querySelector<T>(selector);

  const ctx = gsap.context(() => {
    heroIntro();
    ambient();
    sections();
  }, root);

  // Trigger positions are measured up front; re-measure once web fonts settle the layout.
  let alive = true;
  void document.fonts?.ready.then(() => alive && ScrollTrigger.refresh());
  cleanups.push(() => (alive = false));

  function heroIntro(): void {
    const tl = gsap.timeline();
    const scribble = one<SVGPathElement>('.scribble-path');
    tl.from(q('.kicker'), { y: 20, opacity: 0, duration: 0.8, ease: EASE }).from(
      q('h1 .in'),
      { yPercent: 105, duration: 1.1, ease: EASE, stagger: 0.12 },
      '-=0.5',
    );
    if (scribble) {
      const length = scribble.getTotalLength();
      tl.fromTo(
        scribble,
        { strokeDasharray: length, strokeDashoffset: length },
        { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut' },
        '-=0.3',
      );
    }
    tl.from(
      q('.lede, .hero-actions, .facts'),
      { y: 24, opacity: 0, duration: 0.9, ease: EASE, stagger: 0.1 },
      '-=0.6',
    );

    for (const shape of q<SVGGeometryElement>('.art .draw')) {
      const length = shape.getTotalLength();
      tl.fromTo(
        shape,
        { strokeDasharray: length, strokeDashoffset: length },
        { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut' },
        0.3,
      );
    }
    tl.from(
      q('.roofline, .moon'),
      { opacity: 0, scaleX: 0.6, transformOrigin: '50% 50%', duration: 0.8, ease: 'back.out(1.6)' },
      1.2,
    )
      // Windows switch on one by one; unlit ones animate to their own darker fill.
      .from(
        q('.win'),
        {
          fill: '#111217',
          duration: 0.2,
          stagger: { each: 0.06, from: 'random' },
          ease: 'steps(2)',
        },
        1.4,
      )
      .from(q('.g1'), { x: -40, opacity: 0, duration: 0.9, ease: EASE }, 1.6)
      .from(q('.g2'), { x: 40, opacity: 0, duration: 0.9, ease: EASE }, 2.4);

    const trail = one<SVGPathElement>('.trail');
    const plane = one<SVGGElement>('.plane');
    if (trail && plane) {
      const length = trail.getTotalLength();
      const progress = { t: 0 };
      tl.fromTo(
        trail,
        { strokeDasharray: length, strokeDashoffset: length },
        {
          strokeDashoffset: 0,
          duration: 1.2,
          ease: 'power2.inOut',
          onComplete: () => trail.setAttribute('stroke-dasharray', '3 9'),
        },
        1.9,
      ).fromTo(
        progress,
        { t: 0 },
        {
          t: 1,
          duration: 1.5,
          ease: 'power2.inOut',
          onUpdate: () => {
            const p = trail.getPointAtLength(progress.t * length);
            const ahead = trail.getPointAtLength(Math.min(length, progress.t * length + 1));
            const angle = (Math.atan2(ahead.y - p.y, ahead.x - p.x) * 180) / Math.PI;
            plane.setAttribute(
              'transform',
              `translate(${p.x - 18} ${p.y - 14}) rotate(${angle} 18 14)`,
            );
          },
        },
        1.9,
      );
    }

    // If frames are throttled (background tab), never leave the hero half drawn.
    const safety = window.setTimeout(() => tl.progress() < 1 && tl.progress(1), 5000);
    cleanups.push(() => window.clearTimeout(safety));
  }

  function ambient(): void {
    gsap.to(q('.stars circle'), {
      opacity: 0.2,
      duration: 1.4,
      stagger: { each: 0.4, repeat: -1, yoyo: true },
      ease: 'sine.inOut',
    });
    // A few windows switch off and on now and then, like real flats in the evening.
    const flicker = q('.win').filter((_, i) => i % 7 === 3);
    flicker.forEach((win, i) => {
      gsap.to(win, {
        fill: '#2B2F3A',
        duration: 0.15,
        ease: 'steps(1)',
        repeat: -1,
        yoyo: true,
        repeatDelay: 2.4 + i * 1.3,
        delay: 4 + i * 0.9,
      });
    });
    gsap.to(q('.key'), {
      rotation: 10,
      svgOrigin: '516 310',
      duration: 2.6,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    });
    gsap.to(q('.plant'), {
      rotation: -4,
      svgOrigin: '40 440',
      duration: 3,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    });
    gsap.to(q('.g1'), {
      y: -12,
      duration: 3,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
      delay: 2.5,
    });
    gsap.to(q('.g2'), {
      y: 10,
      duration: 3.4,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
      delay: 3.3,
    });

    // Red glow follows the cursor across the hero.
    const hero = one('app-landing-hero');
    const spot = one('.spot');
    if (hero && spot) {
      let frame = 0;
      const move = (event: PointerEvent): void => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          const rect = hero.getBoundingClientRect();
          spot.style.setProperty('--mx', `${event.clientX - rect.left}px`);
          spot.style.setProperty('--my', `${event.clientY - rect.top}px`);
        });
      };
      hero.addEventListener('pointermove', move);
      cleanups.push(() => {
        hero.removeEventListener('pointermove', move);
        cancelAnimationFrame(frame);
      });
    }

    // The main hero button leans toward the cursor.
    for (const button of q('.magnetic')) {
      const move = (event: PointerEvent): void => {
        const rect = button.getBoundingClientRect();
        gsap.to(button, {
          x: (event.clientX - rect.left - rect.width / 2) * 0.3,
          y: (event.clientY - rect.top - rect.height / 2) * 0.4,
          duration: 0.6,
          ease: EASE,
        });
      };
      const leave = (): void => {
        gsap.to(button, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1, 0.35)' });
      };
      button.addEventListener('pointermove', move);
      button.addEventListener('pointerleave', leave);
      cleanups.push(() => {
        button.removeEventListener('pointermove', move);
        button.removeEventListener('pointerleave', leave);
      });
    }
  }

  function sections(): void {
    for (const head of q('.hv-head')) {
      gsap.from(head.children, {
        y: 40,
        opacity: 0,
        duration: 1,
        ease: EASE,
        stagger: 0.08,
        scrollTrigger: { trigger: head, start: 'top 85%', once: true },
      });
    }

    // Problem: scattered notes fly into the ledger.
    const stage = one('.stage');
    if (stage) {
      const scrub = { trigger: stage, start: 'top 75%', end: 'center 40%', scrub: 0.8 };
      if (window.matchMedia('(min-width: 721px)').matches) {
        gsap.fromTo(
          q('.note'),
          {
            x: (i: number) => [-60, 60, -50, 50][i],
            y: (i: number) => [-30, -30, 30, 30][i],
            rotate: (i: number) => [-16, 14, 12, -12][i],
          },
          {
            x: (i: number) => [90, -90, 90, -90][i],
            y: (i: number) => [80, 80, -80, -80][i],
            rotate: 0,
            scale: 0.7,
            opacity: 0,
            ease: 'power2.in',
            scrollTrigger: scrub,
          },
        );
      } else {
        gsap.to(q('.note'), {
          scale: 0.85,
          opacity: 0.25,
          ease: 'none',
          scrollTrigger: { ...scrub, start: 'top 60%' },
        });
      }
      gsap.from(q('.ledger'), { scale: 0.92, opacity: 0.5, ease: 'none', scrollTrigger: scrub });
      gsap.from(q('.lrow'), {
        x: 30,
        opacity: 0,
        stagger: 0.15,
        ease: 'none',
        scrollTrigger: scrub,
      });
      gsap.from(q('.stamp'), {
        scale: 0,
        rotate: -40,
        duration: 0.8,
        ease: 'back.out(2)',
        scrollTrigger: { trigger: stage, start: 'center 45%', once: true },
      });
    }

    // Features.
    gsap.from(q('.feat'), {
      y: 70,
      opacity: 0,
      duration: 1.1,
      ease: EASE,
      stagger: 0.1,
      scrollTrigger: { trigger: one('.bento'), start: 'top 80%', once: true },
    });
    gsap.from(q('.extra'), {
      y: 30,
      opacity: 0,
      duration: 0.9,
      ease: EASE,
      stagger: 0.08,
      scrollTrigger: { trigger: one('.extras'), start: 'top 90%', once: true },
    });
    const counter = one('[data-count]');
    if (counter) {
      const target = Number(counter.dataset['count']);
      const value = { v: 0 };
      ScrollTrigger.create({
        trigger: counter,
        start: 'top 85%',
        once: true,
        onEnter: () => {
          gsap.to(value, {
            v: target,
            duration: 1.8,
            ease: 'power3.out',
            onUpdate: () => {
              counter.textContent = `₦${Math.round(value.v).toLocaleString('en-NG')}`;
            },
          });
          gsap.from(q('.track i'), { scaleX: 0, duration: 1.8, ease: 'power3.out' });
        },
      });
    }
    gsap.from(q('.tl-arrow'), {
      rotate: -180,
      scale: 0,
      duration: 1,
      ease: 'back.out(1.8)',
      scrollTrigger: { trigger: one('.timeline'), start: 'top 85%', once: true },
    });

    // Big line lights up word by word.
    const line = one('.big-line');
    const words = q('.big-line .w');
    if (line && words.length) {
      ScrollTrigger.create({
        trigger: line,
        start: 'top 80%',
        end: 'bottom 45%',
        scrub: true,
        onUpdate: (self) => {
          const lit = Math.round(self.progress * words.length);
          words.forEach((word, i) => word.classList.toggle('on', i < lit));
        },
      });
    }

    // Steps: the line draws across, numbers fill red in turn.
    const steps = one('.steps-wrap');
    if (steps) {
      gsap.fromTo(
        q('.steps-line i'),
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { trigger: steps, start: 'top 75%', end: 'bottom 70%', scrub: 0.6 },
        },
      );
      q('.step').forEach((step, i) => {
        gsap.from(step, {
          y: 60,
          opacity: 0,
          duration: 1,
          ease: EASE,
          delay: i * 0.08,
          scrollTrigger: { trigger: steps, start: 'top 80%', once: true },
        });
        ScrollTrigger.create({
          trigger: step,
          start: 'top 60%',
          once: true,
          onEnter: () => step.classList.add('lit'),
        });
      });
    }

    // Pricing, FAQ, closing block, footer.
    gsap.from(q('.plan'), {
      y: 80,
      opacity: 0,
      duration: 1.1,
      ease: EASE,
      stagger: 0.12,
      scrollTrigger: { trigger: one('.plans'), start: 'top 82%', once: true },
    });
    gsap.from(q('.qa'), {
      y: 24,
      opacity: 0,
      duration: 0.7,
      ease: EASE,
      stagger: 0.05,
      scrollTrigger: { trigger: one('.faq'), start: 'top 85%', once: true },
    });
    const final = one('.final');
    if (final) {
      gsap.from(final, {
        scale: 0.92,
        duration: 1.2,
        ease: EASE,
        scrollTrigger: { trigger: final, start: 'top 85%', once: true },
      });
      gsap.from(q('.final h2'), {
        y: 60,
        opacity: 0,
        duration: 1.1,
        ease: EASE,
        scrollTrigger: { trigger: final, start: 'top 75%', once: true },
      });
      gsap.to(q('.rings'), {
        rotate: 90,
        ease: 'none',
        scrollTrigger: { trigger: final, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    }
    gsap.from(q('.wordmark'), {
      yPercent: 40,
      opacity: 0,
      duration: 1.4,
      ease: EASE,
      scrollTrigger: { trigger: one('.wordmark'), start: 'top 95%', once: true },
    });
  }

  return {
    scrollTo: (target) =>
      lenis.scrollTo(target === 'top' ? 0 : target, {
        offset: target === 'top' ? 0 : NAV_OFFSET,
        duration: 1.4,
        onComplete: () => ScrollTrigger.update(),
      }),
    setPaused: (paused) => (paused ? lenis.stop() : lenis.start()),
    destroy: () => {
      cleanups.forEach((fn) => fn());
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
      root.classList.remove('hv-motion');
    },
  };
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
