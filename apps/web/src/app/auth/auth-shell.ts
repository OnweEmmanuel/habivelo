import { booleanAttribute, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-auth-shell',
  imports: [RouterLink],
  templateUrl: './auth-shell.html',
  styleUrl: './auth-shell.scss',
})
export class AuthShell {
  /** Wider form column for multi-column signup fields. */
  readonly wide = input(false, { transform: booleanAttribute });
}
