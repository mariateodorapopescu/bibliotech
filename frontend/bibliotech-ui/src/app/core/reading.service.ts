import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from './api';
import { BookReviews, CalendarEvent, ReadingProgress, Recommendation, ReviewItem, Stats } from './models';

@Injectable({ providedIn: 'root' })
export class ReadingService {
  constructor(private http: HttpClient) {}

  reviews(bookId: number): Observable<BookReviews> {
    return this.http.get<BookReviews>(`${API}/books/${bookId}/reviews`);
  }

  saveReview(bookId: number, rating: number, comment: string): Observable<ReviewItem> {
    return this.http.put<ReviewItem>(`${API}/books/${bookId}/review`, { rating, comment });
  }

  deleteReview(bookId: number): Observable<void> {
    return this.http.delete<void>(`${API}/books/${bookId}/review`);
  }

  progress(bookId: number): Observable<ReadingProgress> {
    return this.http.get<ReadingProgress>(`${API}/books/${bookId}/progress`);
  }

  saveProgress(bookId: number, lastPage: number, totalPages: number): Observable<ReadingProgress> {
    return this.http.put<ReadingProgress>(`${API}/books/${bookId}/progress`, { lastPage, totalPages });
  }

  myReviews(): Observable<ReviewItem[]> {
    return this.http.get<ReviewItem[]>(`${API}/me/reviews`);
  }

  stats(): Observable<Stats> {
    return this.http.get<Stats>(`${API}/me/stats`);
  }

  calendar(month: string): Observable<CalendarEvent[]> {
    return this.http.get<CalendarEvent[]>(`${API}/me/calendar`, { params: { month } });
  }

  recommendations(): Observable<Recommendation[]> {
    return this.http.get<Recommendation[]>(`${API}/me/recommendations`);
  }

  pdfDownloadUrl(bookId: number): string {
    return `${API}/books/${bookId}/pdf?download=true`;
  }
}
