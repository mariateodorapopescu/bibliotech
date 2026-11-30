import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

/** Doar utilizatori autentificati. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureLoaded().pipe(map(u => (u ? true : router.createUrlTree(['/login']))));
};

/** Doar administratori. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureLoaded().pipe(
    map(u => (u && u.role === 'ADMIN' ? true : router.createUrlTree([u ? '/books' : '/login'])))
  );
};

/** Administrator sau bibliotecar. */
export const staffGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureLoaded().pipe(
    map(u => (u && (u.role === 'ADMIN' || u.role === 'LIBRARIAN') ? true : router.createUrlTree([u ? '/books' : '/login'])))
  );
};

/** Pagini doar pentru cei care NU sunt autentificati (login, inregistrare). */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureLoaded().pipe(
    map(u => (u ? router.createUrlTree([u.role === 'ADMIN' ? '/admin/users' : u.role === 'LIBRARIAN' ? '/admin/requests' : '/books']) : true))
  );
};
