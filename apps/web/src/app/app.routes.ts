import { Routes } from '@angular/router';

import { Login } from './auth/login';
import { Signup } from './auth/signup';
import { Health } from './health';
import { Landing } from './landing/landing';

export const routes: Routes = [
  { path: '', component: Landing },
  { path: 'login', component: Login },
  { path: 'signup', component: Signup },
  { path: '_dev/health', component: Health },
];
