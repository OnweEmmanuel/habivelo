import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth.guard';
import { Landing } from './landing/landing';

// The landing page ships in the main bundle so first visits paint fast.
// Every other page loads its own chunk when someone opens it.
export const routes: Routes = [
  { path: '', component: Landing },
  { path: 'privacy', loadComponent: () => import('./legal/privacy').then((m) => m.Privacy) },
  { path: 'terms', loadComponent: () => import('./legal/terms').then((m) => m.Terms) },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/login').then((m) => m.Login),
  },
  {
    path: 'signup',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/signup').then((m) => m.Signup),
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/forgot-password').then((m) => m.ForgotPassword),
  },
  {
    path: 'check-email',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/check-email').then((m) => m.CheckEmail),
  },
  {
    path: 'report/:token',
    loadComponent: () => import('./maintenance/report').then((m) => m.MaintenanceReport),
  },
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./app-shell/app-shell').then((m) => m.AppShell),
    children: [
      { path: '', loadComponent: () => import('./dashboard/dashboard').then((m) => m.Dashboard) },
      {
        path: 'properties',
        loadComponent: () => import('./properties/properties').then((m) => m.Properties),
      },
      { path: 'tenants', loadComponent: () => import('./tenants/tenants').then((m) => m.Tenants) },
      { path: 'rent', loadComponent: () => import('./rent/rent').then((m) => m.Rent) },
      {
        path: 'maintenance',
        loadComponent: () => import('./maintenance/maintenance').then((m) => m.Maintenance),
      },
      { path: 'account', loadComponent: () => import('./account/account').then((m) => m.Account) },
      { path: 'settings', redirectTo: 'account', pathMatch: 'full' },
    ],
  },
  { path: '_dev/health', loadComponent: () => import('./health').then((m) => m.Health) },
];
