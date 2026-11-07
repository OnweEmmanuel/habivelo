import { DOCUMENT } from '@angular/common';
import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  IsActiveMatchOptions,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import {
  faBars,
  faBuilding,
  faChartPie,
  faCrown,
  faGear,
  faHouseChimney,
  faMoneyBillWave,
  faRightFromBracket,
  faScrewdriverWrench,
  faUserGroup,
  faXmark,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { filter, map } from 'rxjs';

import { AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { ConfirmService } from '../shared/confirm.service';
import { CurrencyPicker } from '../shared/currency-picker';
import { FaIcon } from '../shared/fa-icon';
import { ToastHost } from '../shared/toast-host';
import { ToastService } from '../shared/toast.service';

interface NavItem {
  path: string;
  label: string;
  icon: IconDefinition;
}

@Component({
  selector: 'app-app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    FaIcon,
    CurrencyPicker,
    ToastHost,
    ConfirmDialog,
  ],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.scss',
})
export class AppShell implements OnInit, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly currency = inject(CurrencyService);

  protected readonly menuOpen = signal(false);
  protected readonly isPro = computed(() => (this.auth.user()?.plan ?? 'free') === 'pro');

  protected readonly icons = {
    home: faHouseChimney,
    menu: faBars,
    close: faXmark,
    logout: faRightFromBracket,
    crown: faCrown,
  };

  // Query strings and fragments never change which section is active.
  protected readonly exactMatch: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    fragment: 'ignored',
    matrixParams: 'ignored',
  };
  protected readonly prefixMatch: IsActiveMatchOptions = { ...this.exactMatch, paths: 'subset' };

  protected readonly nav: NavItem[] = [
    { path: '/app', label: 'Dashboard', icon: faChartPie },
    { path: '/app/properties', label: 'Properties', icon: faBuilding },
    { path: '/app/tenants', label: 'Tenants', icon: faUserGroup },
    { path: '/app/rent', label: 'Rent', icon: faMoneyBillWave },
    { path: '/app/maintenance', label: 'Maintenance', icon: faScrewdriverWrench },
    { path: '/app/account', label: 'Account', icon: faGear },
  ];

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Section shown in the top bar: the longest nav path that matches the current URL. */
  protected readonly section = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    return (
      [...this.nav]
        .sort((a, b) => b.path.length - a.path.length)
        .find((item) => path === item.path || path.startsWith(`${item.path}/`)) ?? this.nav[0]
    );
  });

  protected readonly initials = computed(() => {
    const name = this.auth.user()?.name?.trim() ?? '';
    const parts = name.split(/\s+/).filter(Boolean);
    return (
      (
        (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
      ).toUpperCase() || 'H'
    );
  });

  protected readonly firstName = computed(
    () => this.auth.user()?.name?.trim().split(/\s+/)[0] ?? '',
  );

  protected readonly today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  constructor() {
    afterNextRender(() => this.document.body.classList.add('hv-page'));
  }

  ngOnInit(): void {
    this.currency.loadRates().subscribe();
    this.auth.refreshUser().subscribe();
  }

  ngOnDestroy(): void {
    this.document.body.style.overflow = '';
    this.document.body.classList.remove('hv-page');
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirm.isOpen()) {
      return;
    }
    this.closeMenu();
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => {
      const next = !open;
      this.document.body.style.overflow = next ? 'hidden' : '';
      return next;
    });
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
    this.document.body.style.overflow = '';
  }

  protected onCurrencyChange(code: string): void {
    this.currency.setDisplayCurrency(code);
  }

  protected upgradeSoon(): void {
    this.toast.info('Pro upgrades are coming soon. We’ll notify you when billing opens.');
  }

  protected logout(): void {
    this.closeMenu();
    this.auth.logout();
  }
}
