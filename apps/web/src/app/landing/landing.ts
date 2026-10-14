import { DOCUMENT } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { SiteFooter } from '../shared/site-footer';
import { DashboardPreview } from './dashboard-preview';
import { EarthScene } from './earth-scene';
import { LandingHeader } from './landing-header';
import { RevealDirective } from './reveal.directive';

@Component({
  selector: 'app-landing',
  imports: [LandingHeader, EarthScene, DashboardPreview, RevealDirective, RouterLink, SiteFooter],
  templateUrl: './landing.html',
  styleUrl: './landing.scss',
})
export class Landing implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly route = inject(ActivatedRoute);

  protected readonly benefits = [
    {
      title: 'Know what rent is due',
      copy: 'See upcoming and overdue rent at a glance, without digging through spreadsheets.',
      icon: 'rent' as const,
    },
    {
      title: 'Keep every tenant organised',
      copy: 'Keep tenant details, leases, and notes in one calm place you can trust.',
      icon: 'tenants' as const,
    },
    {
      title: 'Stay on top of maintenance',
      copy: 'Capture requests early and follow them through without losing the thread.',
      icon: 'maintenance' as const,
    },
  ] as const;

  protected readonly features = [
    {
      title: 'Rent tracking',
      copy: 'Mark payments, spot what is due, and keep a clear history for every unit.',
      kind: 'rent' as const,
    },
    {
      title: 'Tenant management',
      copy: 'Store contacts, lease dates, and notes so you always know who is where.',
      kind: 'tenants' as const,
    },
    {
      title: 'Property overview',
      copy: 'See your small portfolio in one view—occupancy, rent status, and open work.',
      kind: 'property' as const,
    },
    {
      title: 'Maintenance requests',
      copy: 'Log issues as they arrive and keep progress visible from open to done.',
      kind: 'maintenance' as const,
    },
  ] as const;

  protected readonly steps = [
    {
      step: '01',
      title: 'Add your property',
      copy: 'Start with the places you already manage. No setup marathon required.',
    },
    {
      step: '02',
      title: 'Add your tenant',
      copy: 'Capture the people and lease details that matter for day-to-day decisions.',
    },
    {
      step: '03',
      title: 'Stay on top of rent and maintenance',
      copy: 'Use one calm workspace to track what is due and what still needs attention.',
    },
  ] as const;

  ngOnInit(): void {
    this.title.setTitle('Habivelo — Calm rental management for independent landlords');
    this.meta.updateTag({
      name: 'description',
      content:
        'Habivelo helps independent landlords track properties, rent, tenants, and maintenance in one calm, reliable workspace.',
    });

    const fragment = this.route.snapshot.fragment;
    if (fragment) {
      queueMicrotask(() => this.scrollToFragment(fragment));
    }
  }

  protected scrollTo(fragment: string, event: Event): void {
    event.preventDefault();
    this.scrollToFragment(fragment);
  }

  private scrollToFragment(fragment: string): void {
    const target = this.document.getElementById(fragment);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target?.focus({ preventScroll: true });
  }
}
