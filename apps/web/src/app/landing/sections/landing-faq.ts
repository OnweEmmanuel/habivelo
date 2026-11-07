import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { faPlus } from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../../shared/fa-icon';

@Component({
  selector: 'app-landing-faq',
  imports: [FaIcon],
  templateUrl: './landing-faq.html',
  styleUrl: './landing-faq.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingFaq {
  protected readonly plus = faPlus;
  protected readonly open = signal<ReadonlySet<number>>(new Set());

  protected readonly items = [
    {
      q: 'Who is Habivelo for?',
      a: 'Independent landlords who manage their own tenants, from a single flat to a few buildings. If you collect rent yourself and keep your own records, it is built for you.',
    },
    {
      q: 'Is it really free?',
      a: 'Yes. The Free plan covers one property, up to three tenants and three active leases, with no card and no time limit.',
    },
    {
      q: 'When is Pro available?',
      a: 'Pro is coming soon for landlords who need more room than the Free plan gives. We are still shaping what it includes, so start on Free now and your records will carry over.',
    },
    {
      q: 'Do my tenants need an account?',
      a: 'No. Tenants get rent reminders by email and report repairs through a private link you share with them.',
    },
    {
      q: 'Does Habivelo collect rent for me?',
      a: 'No. Tenants pay you directly, the way they do today. Add your bank details once, they appear on every reminder, and you mark each payment as received.',
    },
    {
      q: 'Can I use my own currency?',
      a: 'Yes. Pick your currency in account settings and amounts across the app use it.',
    },
    {
      q: 'Can I turn reminders off?',
      a: 'Yes. Rent reminders have their own switch in account settings.',
    },
    {
      q: 'What happens when a lease ends?',
      a: 'You end the tenancy or renew it. Ending keeps the full rent history for that tenant and unit. Renewing builds the next rent schedule.',
    },
  ] as const;

  protected toggle(index: number): void {
    this.open.update((current) => {
      const next = new Set(current);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }
}
