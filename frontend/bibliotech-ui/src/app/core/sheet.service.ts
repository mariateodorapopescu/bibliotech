import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from './api';
import { ReadingSheet, SheetInput } from './models';

/** Fisele de lectura ale membrului autentificat (private, o singura fisa per carte). */
@Injectable({ providedIn: 'root' })
export class SheetService {
  constructor(private http: HttpClient) {}

  mine(): Observable<ReadingSheet[]> {
    return this.http.get<ReadingSheet[]>(`${API}/me/sheets`);
  }

  /** Fisa mea pentru o carte; null (204) daca nu am scris-o inca. */
  forBook(bookId: number): Observable<ReadingSheet | null> {
    return this.http.get<ReadingSheet | null>(`${API}/books/${bookId}/sheet`);
  }

  save(bookId: number, input: SheetInput): Observable<ReadingSheet> {
    return this.http.put<ReadingSheet>(`${API}/books/${bookId}/sheet`, input);
  }

  remove(bookId: number): Observable<void> {
    return this.http.delete<void>(`${API}/books/${bookId}/sheet`);
  }
}
