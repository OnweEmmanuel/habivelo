import { Routes } from '@angular/router';

import { Account } from './account/account';
import { AppShell } from './app-shell/app-shell';
import { CheckEmail } from './auth/check-email';
import { Login } from './auth/login';
import { Signup } from './auth/signup';
import { authGuard, guestGuard } from './core/auth.guard';
import { Dashboard } from './dashboard/dashboard';
import { Health } from './health';
import { Landing } from './landing/landing';
import { Privacy } from './legal/privacy';
import { Terms } from './legal/terms';
import { Maintenance } from './maintenance/maintenance';
import { MaintenanceReport } from './maintenance/report';
import { Properties } from './properties/properties';
import { Rent } from './rent/rent';
import { Tenants } from './tenants/tenants';

export const routes: Routes = [
  { path: '', component: Landing },
  { path: 'privacy', component: Privacy },
  { path: 'terms', component: Terms },
  { path: 'login', component: Login, canActivate: [guestGuard] },
  { path: 'signup', component: Signup, canActivate: [guestGuard] },
  { path: 'check-email', component: CheckEmail, canActivate: [guestGuard] },
  { path: 'report/:token', component: MaintenanceReport },
  {
    path: 'app',
    component: AppShell,
    canActivate: [authGuard],
    children: [
      { path: '', component: Dashboard },
      { path: 'properties', component: Properties },
      { path: 'tenants', component: Tenants },
      { path: 'rent', component: Rent },
      { path: 'maintenance', component: Maintenance },
      { path: 'account', component: Account },
      { path: 'settings', redirectTo: 'account', pathMatch: 'full' },
    ],
  },
  { path: '_dev/health', component: Health },
];
