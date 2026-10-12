import { Component, OnInit, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { catchError, map, of, startWith } from 'rxjs';

import { HealthService } from './health.service';

type HealthView =
  | { readonly state: 'loading' }
  | { readonly state: 'success'; readonly status: string; readonly application: string }
  | { readonly state: 'error' };

@Component({
  selector: 'app-health',
  templateUrl: './health.html',
  styleUrl: './health.scss',
})
export class Health implements OnInit {
  private readonly healthService = inject(HealthService);
  private readonly title = inject(Title);

  ngOnInit(): void {
    this.title.setTitle('Habivelo — Development health');
  }

  protected readonly view = toSignal(
    this.healthService.getHealth().pipe(
      map(
        (health): HealthView => ({
          state: 'success',
          status: health.status,
          application: health.application,
        }),
      ),
      startWith<HealthView>({ state: 'loading' }),
      catchError(() => of<HealthView>({ state: 'error' })),
    ),
    { initialValue: { state: 'loading' } satisfies HealthView },
  );
}
