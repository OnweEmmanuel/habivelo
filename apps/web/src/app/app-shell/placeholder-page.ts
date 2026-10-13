import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { Icon } from '../shared/icons';

@Component({
  selector: 'app-placeholder-page',
  imports: [Icon],
  template: `
    <div class="page">
      <div class="icon" aria-hidden="true">
        <app-icon [name]="icon()" [size]="22" />
      </div>
      <h1 class="font-display">{{ titleText() }}</h1>
      <p>{{ description() }}</p>
    </div>
  `,
  styles: `
    .page {
      max-width: 34rem;
      padding: 2rem 1.5rem;
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      background: var(--color-surface);
      box-shadow: var(--shadow);
    }

    .icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.75rem;
      height: 2.75rem;
      border-radius: 0.9rem;
      background: color-mix(in srgb, var(--color-sky) 70%, white);
      color: var(--color-ocean);
    }

    h1 {
      margin: 1rem 0 0;
      color: var(--color-ocean);
      font-size: 1.55rem;
      font-weight: 600;
    }

    p {
      margin: 0.6rem 0 0;
      color: var(--color-text-muted);
      line-height: 1.6;
    }
  `,
})
export class PlaceholderPage implements OnInit, OnDestroy {
  private readonly title = inject(Title);
  private readonly route = inject(ActivatedRoute);
  private sub?: Subscription;

  readonly titleText = signal('Coming soon');
  readonly description = signal('This section is on the way.');
  readonly icon = signal('building');

  ngOnInit(): void {
    this.sub = this.route.data.subscribe((data) => {
      this.titleText.set(String(data['titleText'] ?? 'Coming soon'));
      this.description.set(String(data['description'] ?? 'This section is on the way.'));
      this.icon.set(String(data['icon'] ?? 'building'));
      this.title.setTitle(`${this.titleText()} | Habivelo`);
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
