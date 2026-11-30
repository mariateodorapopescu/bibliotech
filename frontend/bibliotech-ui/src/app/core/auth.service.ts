import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, catchError, finalize, of, shareReplay, tap } from 'rxjs';
import { API } from './api';
import { User } from './models';

/** Tine minte utilizatorul autentificat (sesiunea este in cookie-ul JSESSIONID, gestionat de browser). */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly userSubject = new BehaviorSubject<User | null>(null);
  readonly user$ = this.userSubject.asObservable();
  private loaded = false;
  private pending: Observable<User | null> | null = null;

  constructor(private http: HttpClient) {}

  get user(): User | null {
    return this.userSubject.value;
  }

  get isAdmin(): boolean {
    return this.user?.role === 'ADMIN';
  }

  /** Administrator sau bibliotecar: vede ecranele de gestiune (bibliotecarul doar pentru biblioteca lui). */
  get isStaff(): boolean {
    return this.user?.role === 'ADMIN' || this.user?.role === 'LIBRARIAN';
  }

  /** La prima apelare intreaba backend-ul daca exista o sesiune activa. */
  ensureLoaded(): Observable<User | null> {
    if (this.loaded) {
      return of(this.user);
    }
    if (!this.pending) {
      this.pending = this.http.get<User>(`${API}/auth/me`).pipe(
        tap(u => {
          this.userSubject.next(u);
          this.loaded = true;
        }),
        catchError(() => {
          this.userSubject.next(null);
          this.loaded = true;
          return of(null);
        }),
        finalize(() => (this.pending = null)),
        shareReplay(1)
      );
    }
    return this.pending;
  }

  login(username: string, password: string): Observable<User> {
    return this.http.post<User>(`${API}/auth/login`, { username, password }).pipe(
      tap(u => {
        this.userSubject.next(u);
        this.loaded = true;
      })
    );
  }

  logout(): Observable<unknown> {
    return this.http.post(`${API}/auth/logout`, {}).pipe(tap(() => this.clear()));
  }

  register(form: FormData): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API}/auth/register`, form);
  }

  verifyEmail(username: string, code: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API}/auth/verify-email`, { username, code });
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API}/auth/forgot-password`, { email });
  }

  resetPassword(email: string, code: string, newPassword: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API}/auth/reset-password`, { email, code, newPassword });
  }

  resendCode(username: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API}/auth/resend-code`, { username });
  }

  setUser(u: User): void {
    this.userSubject.next(u);
  }

  clear(): void {
    this.userSubject.next(null);
    this.loaded = true;
  }
}
