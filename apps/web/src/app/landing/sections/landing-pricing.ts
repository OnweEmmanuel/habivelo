import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { faArrowRight, faCheck, faCircleCheck } from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../../shared/fa-icon';

@Component({
  selector: 'app-landing-pricing',
  imports: [RouterLink, FaIcon],
  templateUrl: './landing-pricing.html',
  styleUrl: './landing-pricing.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingPricing {
  protected readonly icons = { check: faCheck, ok: faCircleCheck, arrow: faArrowRight };

  // Limits mirror apps/api/app/Support/PlanLimits.php.
  protected readonly free = [
    '1 property',
    'Up to 3 tenants and 3 active leases',
    'Rent ledger, email reminders, repair links',
  ] as const;

  // Pro isn't defined yet, so promise direction, not specifics.
  protected readonly pro = [
    'Room for more properties and tenants',
    'More tools as your portfolio grows',
    'Everything in Free',
  ] as const;
}
