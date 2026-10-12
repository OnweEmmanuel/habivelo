import { Routes } from '@angular/router';

import { Health } from './health';
import { Landing } from './landing/landing';

export const routes: Routes = [
  { path: '', component: Landing },
  { path: '_dev/health', component: Health },
];
