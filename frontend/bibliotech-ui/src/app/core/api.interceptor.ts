import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError, timeout } from 'rxjs';
import { API } from './api';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';

function readCookie(name: string): string | null {
  const match = document.cookie.split('; ').find(c => c.startsWith(name + '='));
  return match ? decodeURIComponent(match.substring(name.length + 1)) : null;
}

/**
 * Pentru cererile catre backend:
 *  - trimite cookie-ul de sesiune (withCredentials);
 *  - pune tokenul CSRF (din cookie-ul XSRF-TOKEN) in antetul X-XSRF-TOKEN la cererile care modifica date;
 *  - la 401 (sesiune expirata) te trimite la login.
 */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API)) {
    return next(req);
  }
  const router = inject(Router);
  const auth = inject(AuthService);
  const toasts = inject(ToastService);

  let headers = req.headers;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const token = readCookie('XSRF-TOKEN');
    if (token) {
      headers = headers.set('X-XSRF-TOKEN', token);
    }
  }
  const isAuth = req.url.includes('/auth/');
  return next(req.clone({ withCredentials: true, headers })).pipe(
    // autentificarea nu trebuie sa se invarta la nesfarsit daca serverul nu raspunde
    timeout({ first: isAuth ? 15000 : 60000 }),
    catchError(err => {
      const isAuthCall = req.url.includes('/auth/');
      if (err.status === 401 && !isAuthCall) {
        if (auth.user) {
          toasts.info('Sesiunea a expirat. Autentifică-te din nou.');
        }
        auth.clear();
        router.navigate(['/login']);
      }
      return throwError(() => err);
    })
  );
};
