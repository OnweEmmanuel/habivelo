import { Component, OnInit, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { LandingHeader } from '../landing/landing-header';
import { SiteFooter } from '../shared/site-footer';

@Component({
  selector: 'app-terms',
  imports: [LandingHeader, SiteFooter, RouterLink],
  templateUrl: './terms.html',
  styleUrl: './legal.scss',
})
export class Terms implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  ngOnInit(): void {
    this.title.setTitle('Terms of Use | Habivelo');
    this.meta.updateTag({
      name: 'description',
      content:
        'Terms of use for the Habivelo landlord workspace, including accounts, acceptable use, and responsibilities.',
    });
  }
}
