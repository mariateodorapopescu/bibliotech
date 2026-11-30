import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { API } from './api';
import { AuthService } from './auth.service';
import { User } from './models';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  constructor(private http: HttpClient, private auth: AuthService) {}

  update(data: { firstName: string; lastName: string; email: string; phone: string; street?: string; streetNumber?: string; city?: string; county?: string; latitude?: number | null; longitude?: number | null }): Observable<User> {
    return this.http.put<User>(`${API}/me`, data).pipe(tap(u => this.auth.setUser(u)));
  }

  changePassword(currentPassword: string, newPassword: string): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${API}/me/password`, { currentPassword, newPassword });
  }

  deleteAccount(password: string): Observable<{ message: string }> {
    // DELETE cu corp: backend-ul cere parola
    return this.http.delete<{ message: string }>(`${API}/me`, { body: { password } });
  }

  uploadAvatar(file: File): Observable<User> {
    return this.upload('avatar', file);
  }

  uploadBanner(file: File): Observable<User> {
    return this.upload('banner', file);
  }

  private upload(kind: 'avatar' | 'banner', file: File): Observable<User> {
    const form = new FormData();
    form.append('file', file);
    return this.http.put<User>(`${API}/me/${kind}`, form).pipe(tap(u => this.auth.setUser(u)));
  }
}
