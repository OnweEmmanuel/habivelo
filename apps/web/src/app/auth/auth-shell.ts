import { DOCUMENT } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  faArrowLeft,
  faCheck,
  faCircleCheck,
  faClock,
  faHouseChimney,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../shared/fa-icon';

/** Frame for sign in, sign up and email verification: form on the left, brand panel on the right. */
@Component({
  selector: 'app-auth-shell',
  imports: [RouterLink, FaIcon],
  templateUrl: './auth-shell.html',
  styleUrl: './auth-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShell {
  /** Wider form column for multi-column signup fields. */
  readonly wide = input(false, { transform: booleanAttribute });
  /** Hide the footer terms and privacy links when the page already links them inline. */
  readonly hideLegal = input(false, { transform: booleanAttribute });

  protected readonly icons = {
    home: faHouseChimney,
    back: faArrowLeft,
    ok: faCircleCheck,
    paid: faCheck,
    due: faClock,
    late: faTriangleExclamation,
  };

  protected readonly rows = [
    { unit: 'Flat 4B', who: 'Ifeoma Chukwu', amount: '₦450,000', status: 'paid', label: 'Paid' },
    {
      unit: 'Unit 12',
      who: 'Tunde Bakare',
      amount: '₦385,000',
      status: 'due',
      label: 'Due in 2 days',
    },
    {
      unit: 'Garden Cottage',
      who: 'Amara Nwosu',
      amount: '₦610,000',
      status: 'late',
      label: 'Overdue',
    },
  ] as const;

  protected readonly perks = [
    'Free for your first property',
    'No card needed',
    'Reminders go out for you',
  ] as const;

  constructor() {
    const document = inject(DOCUMENT);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      document.body.classList.add('hv-page');
      destroyRef.onDestroy(() => document.body.classList.remove('hv-page'));
    });
  }
}
