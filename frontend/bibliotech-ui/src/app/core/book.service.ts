import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from './api';
import { Book, BookFilters, Category, Page } from './models';

@Injectable({ providedIn: 'root' })
export class BookService {
  constructor(private http: HttpClient) {}

  search(query: string, categoryId: number | null, page: number, size = 12, filters?: BookFilters): Observable<Page<Book>> {
    let params = new HttpParams().set('query', query).set('page', page).set('size', size);
    if (categoryId !== null) {
      params = params.set('categoryId', categoryId);
    }
    if (filters) {
      if (filters.available) { params = params.set('available', true); }
      if (filters.pdf) { params = params.set('pdf', true); }
      if (filters.yearFrom !== null) { params = params.set('yearFrom', filters.yearFrom); }
      if (filters.yearTo !== null) { params = params.set('yearTo', filters.yearTo); }
      if (filters.sort !== 'title') { params = params.set('sort', filters.sort); }
    }
    return this.http.get<Page<Book>>(`${API}/books`, { params });
  }

  get(id: number): Observable<Book> {
    return this.http.get<Book>(`${API}/books/${id}`);
  }

  category(id: number): Observable<Category> {
    return this.http.get<Category>(`${API}/categories/${id}`);
  }

  categories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${API}/categories`);
  }

  pdfUrl(id: number): string {
    return `${API}/books/${id}/pdf`;
  }
}
