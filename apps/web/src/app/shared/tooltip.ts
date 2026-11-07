import { DOCUMENT } from '@angular/common';
import { Directive, ElementRef, OnDestroy, inject, input } from '@angular/core';

let nextId = 0;

/**
 * Small branded tooltip: `<button appTip="Edit property">`.
 * Rendered on <body> so scroll containers and dialogs never clip it. Shows on hover and keyboard
 * focus, and is linked with aria-describedby so screen readers announce it too.
 */
@Directive({
  selector: '[appTip]',
  host: {
    '(mouseenter)': 'show()',
    '(focusin)': 'show()',
    '(mouseleave)': 'hide()',
    '(focusout)': 'hide()',
    '(click)': 'hide()',
    '[attr.aria-describedby]': 'tip ? id : null',
  },
})
export class Tooltip implements OnDestroy {
  readonly appTip = input.required<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  protected readonly id = `hv-tip-${++nextId}`;
  protected tip: HTMLElement | null = null;

  show(): void {
    const text = this.appTip()?.trim();
    if (!text || this.tip) {
      return;
    }
    const tip = this.document.createElement('div');
    tip.id = this.id;
    tip.className = 'hv-tip';
    tip.setAttribute('role', 'tooltip');
    tip.textContent = text;
    this.document.body.appendChild(tip);
    this.tip = tip;

    const rect = this.host.nativeElement.getBoundingClientRect();
    const { width, height } = tip.getBoundingClientRect();
    const margin = 8;
    const left = Math.min(
      Math.max(margin, rect.left + rect.width / 2 - width / 2),
      window.innerWidth - width - margin,
    );
    // Above the element, or below when there's no room.
    const above = rect.top - height - margin >= 0;
    tip.style.left = `${left}px`;
    tip.style.top = `${above ? rect.top - height - margin : rect.bottom + margin}px`;
    tip.dataset['side'] = above ? 'top' : 'bottom';
    requestAnimationFrame(() => tip.classList.add('on'));
  }

  hide(): void {
    this.tip?.remove();
    this.tip = null;
  }

  ngOnDestroy(): void {
    this.hide();
  }
}
