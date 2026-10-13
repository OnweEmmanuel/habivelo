import { Routes } from '@angular/router';

import { AppShell } from './app-shell/app-shell';
import { PlaceholderPage } from './app-shell/placeholder-page';
import { CheckEmail } from './auth/check-email';
import { Login } from './auth/login';
import { Signup } from './auth/signup';
import { authGuard, guestGuard } from './core/auth.guard';
import { Dashboard } from './dashboard/dashboard';
import { Health } from './health';
import { Landing } from './landing/landing';

export const routes: Routes = [
  { path: '', component: Landing },
  { path: 'login', component: Login, canActivate: [guestGuard] },
  { path: 'signup', component: Signup, canActivate: [guestGuard] },
  { path: 'check-email', component: CheckEmail, canActivate: [guestGuard] },
  {
    path: 'app',
    component: AppShell,
    canActivate: [authGuard],
    children: [
      { path: '', component: Dashboard },
      {
        path: 'properties',
        component: PlaceholderPage,
        data: {
          titleText: 'Properties',
          description: 'Add buildings and units here next. Your dashboard empty state already points here.',
          icon: 'building',
        },
      },
      {
        path: 'tenants',
        component: PlaceholderPage,
        data: {
          titleText: 'Tenants',
          description: 'Tenant profiles and lease links will live here once property setup is ready.',
          icon: 'users',
        },
      },
      {
        path: 'rent',
        component: PlaceholderPage,
        data: {
          titleText: 'Rent',
          description: 'Expected, collected and overdue rent tracking will appear in this workspace.',
          icon: 'hand-coins',
        },
      },
      {
        path: 'maintenance',
        component: PlaceholderPage,
        data: {
          titleText: 'Maintenance',
          description: 'Repair requests and status updates will be managed from this section.',
          icon: 'wrench',
        },
      },
      {
        path: 'settings',
        component: PlaceholderPage,
        data: {
          titleText: 'Settings',
          description: 'Account preferences beyond currency will land here. Use the top bar to switch currency now.',
          icon: 'settings',
        },
      },
    ],
  },
  { path: '_dev/health', component: Health },
];
