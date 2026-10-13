import { DOCUMENT } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { CurrencyService } from '../core/currency.service';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { ConfirmService } from '../shared/confirm.service';
import { CurrencyPicker } from '../shared/currency-picker';
import { Icon } from '../shared/icons';
import { ToastHost } from '../shared/toast-host';
import { ToastService } from '../shared/toast.service';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    Icon,
    CurrencyPicker,
    ToastHost,
    ConfirmDialog,
  ],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.scss',
})
export class AppShell implements OnInit, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly currency = inject(CurrencyService);

  protected readonly menuOpen = signal(false);
  protected readonly showUpgrade = computed(() => (this.auth.user()?.plan ?? 'free') !== 'pro');

  protected readonly nav: NavItem[] = [
    { path: '/app', label: 'Dashboard', icon: 'layout-dashboard' },
    { path: '/app/properties', label: 'Properties', icon: 'building' },
    { path: '/app/tenants', label: 'Tenants', icon: 'users' },
    { path: '/app/rent', label: 'Rent', icon: 'hand-coins' },
    { path: '/app/maintenance', label: 'Maintenance', icon: 'wrench' },
    { path: '/app/account', label: 'Account', icon: 'settings' },
  ];

  ngOnInit(): void {
    this.currency.loadRates().subscribe();
    this.auth.refreshUser().subscribe();
  }

  ngOnDestroy(): void {
    this.document.body.style.overflow = '';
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
