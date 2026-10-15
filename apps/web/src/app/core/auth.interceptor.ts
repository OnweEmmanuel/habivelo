import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

function resolveApiUrl(url: string): string {
  const base = environment.apiBaseUrl.replace(/\/$/, '');
  if (base && url.startsWith('/api/')) {
    return `${base}${url}`;
  }
  return url;
}

function isApiRequest(url: string): boolean {
  if (url.startsWith('/api/')) {
    return true;
  }

  const base = environment.apiBaseUrl.replace(/\/$/, '');
  return base !== '' && url.startsWith(`${base}/api/`);
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  const url = resolveApiUrl(req.url);

  if (!isApiRequest(url)) {
    return next(url === req.url ? req : req.clone({ url }));
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return next(
    req.clone({
      url,
      setHeaders: headers,
    }),
  );
};
