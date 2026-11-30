import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from './api';
import { Loan, LoanRequestItem } from './models';

@Injectable({ providedIn: 'root' })
export class LoanService {
  constructor(private http: HttpClient) {}

  myLoans(): Observable<Loan[]> {
    return this.http.get<Loan[]>(`${API}/my-loans`);
  }

  /** Membrul cere un imprumut; administratorul il aproba sau il respinge. */
  request(bookId: number, libraryId: number, pickupAt?: string): Observable<LoanRequestItem> {
    return this.http.post<LoanRequestItem>(`${API}/loan-requests`, { bookId, libraryId, pickupAt });
  }

  myRequests(): Observable<LoanRequestItem[]> {
    return this.http.get<LoanRequestItem[]>(`${API}/my-loan-requests`);
  }
}
