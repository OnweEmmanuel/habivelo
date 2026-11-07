import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';

/**
 * Renders a Font Awesome Free icon as inline SVG.
 * Pass any icon from `@fortawesome/free-solid-svg-icons`; only the icons you import are bundled.
 * Sized by `font-size` and coloured by `color`, like a glyph.
 */
@Component({
  selector: 'app-fa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    [attr.viewBox]="viewBox()"
    aria-hidden="true"
    focusable="false"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path fill="currentColor" [attr.d]="path()" />
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      line-height: 0;
    }

    svg {
      width: auto;
      height: 1em;
      overflow: visible;
    }
  `,
})
export class FaIcon {
  readonly icon = input.required<IconDefinition>();

  protected readonly viewBox = computed(() => {
    const [width, height] = this.icon().icon;
    return `0 0 ${width} ${height}`;
  });

  protected readonly path = computed(() => {
    const data = this.icon().icon[4];
    return Array.isArray(data) ? data.join(' ') : data;
  });
}
