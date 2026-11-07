import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  faArrowRight,
  faCheck,
  faCircleCheck,
  faCirclePlay,
  faPaperPlane,
} from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../../shared/fa-icon';

interface ArtWindow {
  readonly x: number;
  readonly y: number;
  readonly lit: boolean;
}

/** Window grid for the hero illustration. `dark` lists the [row, col] cells left unlit. */
function windowGrid(
  xs: readonly number[],
  ys: readonly number[],
  dark: readonly (readonly [number, number])[],
): ArtWindow[] {
  return ys.flatMap((y, row) =>
    xs.map((x, col) => ({ x, y, lit: !dark.some(([r, c]) => r === row && c === col) })),
  );
}

@Component({
  selector: 'app-landing-hero',
  imports: [RouterLink, FaIcon],
  templateUrl: './landing-hero.html',
  styleUrl: './landing-hero.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingHero {
  readonly sectionSelected = output<string>();

  protected readonly icons = {
    arrow: faArrowRight,
    play: faCirclePlay,
    ok: faCircleCheck,
    check: faCheck,
    plane: faPaperPlane,
  };

  protected readonly lit = '#DFE5EB';
  protected readonly dark = '#2B2F3A';

  protected readonly towerWindows = windowGrid(
    [178, 227, 276],
    [118, 162, 206, 250, 294, 338],
    [
      [0, 2],
      [2, 0],
      [3, 1],
      [5, 2],
    ],
  );
  protected readonly midWindows = windowGrid(
    [358, 396, 434],
    [226, 270, 314, 358],
    [
      [1, 1],
      [3, 0],
    ],
  );
  protected readonly lowWindows = windowGrid([82, 110], [346, 390], [[1, 1]]);
  // Railings under alternate tower floors.
  protected readonly balconies = [162, 250, 338].flatMap((y) => [
    `M172 ${y + 36} H212 M172 ${y + 36} V${y + 28} M212 ${y + 36} V${y + 28}`,
    `M270 ${y + 36} H310 M270 ${y + 36} V${y + 28} M310 ${y + 36} V${y + 28}`,
  ]);

  protected readonly facts = [
    'Free for your first property',
    'No card needed',
    'Set up in two minutes',
  ] as const;

  protected select(id: string, event: Event): void {
    event.preventDefault();
    this.sectionSelected.emit(id);
  }
}
