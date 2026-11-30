import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from './api';
import { AdminUser, BookStock, Library, LibraryForm, NewLibrarian } from './models';

@Injectable({ providedIn: 'root' })
export class LibraryService {
  constructor(private http: HttpClient) {}

  list(): Observable<Library[]> {
    return this.http.get<Library[]>(`${API}/libraries`);
  }

  ofBook(bookId: number): Observable<BookStock[]> {
    return this.http.get<BookStock[]>(`${API}/books/${bookId}/libraries`);
  }

  create(f: LibraryForm): Observable<Library> {
    return this.http.post<Library>(`${API}/admin/libraries`, f);
  }

  update(id: number, f: LibraryForm): Observable<Library> {
    return this.http.put<Library>(`${API}/admin/libraries/${id}`, f);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/admin/libraries/${id}`);
  }

  librarians(): Observable<AdminUser[]> {
    return this.http.get<AdminUser[]>(`${API}/admin/librarians`);
  }

  createLibrarian(b: NewLibrarian): Observable<AdminUser> {
    return this.http.post<AdminUser>(`${API}/admin/librarians`, b);
  }

  stock(libraryId: number): Observable<BookStock[]> {
    return this.http.get<BookStock[]>(`${API}/admin/stock/${libraryId}`);
  }

  setStock(libraryId: number, bookId: number, totalCopies: number): Observable<BookStock> {
    return this.http.put<BookStock>(`${API}/admin/stock/${libraryId}/${bookId}`, { totalCopies });
  }
}

/** Distanta in km intre doua puncte (formula Haversine). */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}
