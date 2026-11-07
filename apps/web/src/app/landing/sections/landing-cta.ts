import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { faCircleExclamation, faEnvelope } from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../../shared/fa-icon';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-landing-cta',
  imports: [RouterLink, FaIcon],
  templateUrl: './landing-cta.html',
  styleUrl: './landing-cta.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingCta {
  private readonly router = inject(Router);

  protected readonly icons = { mail: faEnvelope, error: faCircleExclamation };
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected submit(event: Event, input: HTMLInputElement): void {
    event.preventDefault();
    const email = input.value.trim();

    if (!email) {
      this.error.set('Enter your email address to create an account.');
      input.focus();
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      this.error.set('That email looks incomplete. Check for a missing @ or domain.');
      input.focus();
      return;
    }

    this.error.set(null);
    this.busy.set(true);
    // Hand the email to the signup page through navigation state, never the URL.
    void this.router
      .navigate(['/signup'], { state: { email } })
      .finally(() => this.busy.set(false));
  }

  protected clearError(): void {
    if (this.error()) {
      this.error.set(null);
    }
  }
}
