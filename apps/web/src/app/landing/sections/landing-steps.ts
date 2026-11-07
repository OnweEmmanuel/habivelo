import { ChangeDetectionStrategy, Component } from '@angular/core';
import { faCheck } from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../../shared/fa-icon';

@Component({
  selector: 'app-landing-steps',
  imports: [FaIcon],
  templateUrl: './landing-steps.html',
  styleUrl: './landing-steps.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingSteps {
  protected readonly check = faCheck;

  protected readonly steps = [
    {
      n: '01',
      title: 'Add your property',
      copy: 'Give it a name and an address. That is all you need before your first tenant.',
      fields: [
        ['Property', 'Admiralty Court'],
        ['Units', 'Flat 2A, Flat 4B'],
      ],
    },
    {
      n: '02',
      title: 'Add the tenant and lease',
      copy: 'Enter the start date, the rent and how often it is due. Habivelo builds the rent schedule.',
      fields: [
        ['Tenant', 'Kelechi Obi'],
        ['Rent', '₦420,000 monthly'],
      ],
    },
    {
      n: '03',
      title: 'Mark rent as it arrives',
      copy: 'Reminders go out before every due date. Your dashboard shows what is still outstanding.',
      fields: [],
    },
  ] as const;
}
