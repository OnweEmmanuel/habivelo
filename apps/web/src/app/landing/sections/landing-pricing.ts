import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { faArrowRight, faCheck, faCircleCheck } from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../../shared/fa-icon';
import { PLAN_TIERS } from '../../shared/plans';

@Component({
  selector: 'app-landing-pricing',
  imports: [RouterLink, FaIcon],
  templateUrl: './landing-pricing.html',
  styleUrl: './landing-pricing.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingPricing {
  protected readonly icons = { check: faCheck, ok: faCircleCheck, arrow: faArrowRight };
  protected readonly tiers = PLAN_TIERS;
}
