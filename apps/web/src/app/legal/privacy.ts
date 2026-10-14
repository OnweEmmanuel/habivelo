import { Component, OnInit, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { LandingHeader } from '../landing/landing-header';
import { SiteFooter } from '../shared/site-footer';

@Component({
  selector: 'app-privacy',
  imports: [LandingHeader, SiteFooter, RouterLink],
  templateUrl: './privacy.html',
  styleUrl: './legal.scss',
})
export class Privacy implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  ngOnInit(): void {
    this.title.setTitle('Privacy Policy | Habivelo');
    this.meta.updateTag({
      name: 'description',
      content:
        'How Habivelo collects, uses, and protects landlord and tenant information in the rental workspace.',
    });
  }
}
