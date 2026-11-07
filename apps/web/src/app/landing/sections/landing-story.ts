import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import {
  faArrowRight,
  faBook,
  faBuildingColumns,
  faCheck,
  faClock,
  faCommentDots,
  faTable,
  faTriangleExclamation,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../../shared/fa-icon';

interface Note {
  readonly source: string;
  readonly text: string;
  readonly icon: IconDefinition;
}

interface LedgerRow {
  readonly unit: string;
  readonly detail: string;
  readonly amount: string;
  readonly status: 'paid' | 'due' | 'late';
  readonly label: string;
}

@Component({
  selector: 'app-landing-story',
  imports: [FaIcon],
  templateUrl: './landing-story.html',
  styleUrl: './landing-story.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingStory {
  readonly sectionSelected = output<string>();

  protected readonly arrow = faArrowRight;
  protected readonly statusIcon = { paid: faCheck, due: faClock, late: faTriangleExclamation };

  protected readonly notes: readonly Note[] = [
    { source: 'rent_FINAL(3).xlsx', text: 'Row 14: Unit 12 paid?? check', icon: faTable },
    { source: 'Bank alert', text: 'CR NGN385,000.00 TRF/B***KARE/NOV', icon: faBuildingColumns },
    { source: 'Notebook', text: 'Flat 2A tap leaking. Call plumber Mon', icon: faBook },
    { source: 'Chat', text: 'Good morning sir, I will send it Friday', icon: faCommentDots },
  ];

  protected readonly rows: readonly LedgerRow[] = [
    { unit: 'Flat 4B', detail: 'Ifeoma Chukwu', amount: '₦450,000', status: 'paid', label: 'Paid' },
    { unit: 'Unit 12', detail: 'Tunde Bakare', amount: '₦385,000', status: 'paid', label: 'Paid' },
    {
      unit: 'Garden Cottage',
      detail: 'Amara Nwosu',
      amount: '₦610,000',
      status: 'late',
      label: '6 days late',
    },
    {
      unit: 'Flat 2A',
      detail: 'Kelechi Obi · tap repair open',
      amount: '₦420,000',
      status: 'due',
      label: 'Due 10 Nov',
    },
  ];

  protected select(id: string, event: Event): void {
    event.preventDefault();
    this.sectionSelected.emit(id);
  }
}
