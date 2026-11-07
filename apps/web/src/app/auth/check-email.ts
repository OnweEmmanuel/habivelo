import { Component, OnInit, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { FaIcon } from '../shared/fa-icon';
import { AUTH_ICONS } from './auth-icons';
import { AuthShell } from './auth-shell';

@Component({
  selector: 'app-check-email',
  imports: [AuthShell, FaIcon, RouterLink],
  templateUrl: './check-email.html',
  styleUrl: './check-email.scss',
})
export class CheckEmail implements OnInit {
  protected readonly icons = AUTH_ICONS;
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly title = inject(Title);

  readonly email = signal('');
  readonly status = signal<string | null>(null);
  readonly resending = signal(false);

  ngOnInit(): void {
    this.title.setTitle('Verify your email | Habivelo');
    const email = this.route.snapshot.queryParamMap.get('email') ?? '';
    this.email.set(email);
    // Signup created the account but the email didn't go out; say so instead of "check your inbox".
    if (this.route.snapshot.queryParamMap.get('sent') === '0') {
      this.status.set(
        "Your account is ready, but we couldn't send the verification email just now. Use the button above to try again.",
      );
    }
  }

  resend(): void {
    const email = this.email();
    if (!email || this.resending()) {
      return;
    }

    this.resending.set(true);
    this.status.set(null);
    this.auth.resendVerification(email).subscribe({
      next: (response) => {
        this.status.set(response.message);
        this.resending.set(false);
      },
      error: (error) => {
        this.status.set(this.auth.extractErrorMessage(error));
        this.resending.set(false);
      },
    });
  }
}
