import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { faHouseChimney } from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../../shared/fa-icon';
import { goToLandingSection } from '../landing-header';

@Component({
  selector: 'app-landing-footer',
  imports: [RouterLink, FaIcon],
  templateUrl: './landing-footer.html',
  styleUrl: './landing-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingFooter {
  private readonly router = inject(Router);

  readonly sectionSelected = output<string>();

  protected readonly home = faHouseChimney;
  protected readonly year = new Date().getFullYear();
  protected readonly product = [
    { id: 'features', label: 'Features' },
    { id: 'how', label: 'How it works' },
    { id: 'pricing', label: 'Pricing' },
    { id: 'faq', label: 'FAQ' },
  ] as const;

  protected select(id: string, event: Event): void {
    event.preventDefault();
    goToLandingSection(this.router, id, () => this.sectionSelected.emit(id));
  }
}
