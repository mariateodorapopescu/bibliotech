import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { API } from './api';
import { AdminUser, NewUser, Book, BookRequest, Category, Loan, LoanRequestItem, Page } from './models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly base = `${API}/admin`;

  /** Numarul cererilor in asteptare, afisat ca insigna in meniu. */
  readonly pendingCount$ = new BehaviorSubject<number>(0);

  constructor(private http: HttpClient) {}

  // ---- cereri de imprumut ----
  requests(status: string, page = 0): Observable<Page<LoanRequestItem>> {
    return this.http.get<Page<LoanRequestItem>>(`${this.base}/loan-requests`, {
      params: new HttpParams().set('status', status).set('page', page),
    });
  }

  refreshPending(): void {
    this.http.get<{ count: number }>(`${this.base}/loan-requests/pending-count`).subscribe({
      next: r => this.pendingCount$.next(r.count),
      error: () => {},
    });
  }

  approveRequest(id: number): Observable<LoanRequestItem> {
    return this.http.post<LoanRequestItem>(`${this.base}/loan-requests/${id}/approve`, {}).pipe(tap(() => this.refreshPending()));
  }

  rejectRequest(id: number, note: string): Observable<LoanRequestItem> {
    return this.http.post<LoanRequestItem>(`${this.base}/loan-requests/${id}/reject`, { note }).pipe(tap(() => this.refreshPending()));
  }

  // ---- utilizatori ----
  users(status: string, q = '', page = 0, size = 25): Observable<Page<AdminUser>> {
    const params = new HttpParams().set('status', status).set('q', q).set('page', page).set('size', size);
    return this.http.get<Page<AdminUser>>(`${this.base}/users`, { params });
  }

  createUser(body: NewUser): Observable<AdminUser> {
    return this.http.post<AdminUser>(`${this.base}/users`, body);
  }

  updateUser(id: number, body: { firstName: string; lastName: string; email: string; phone: string; status: string }): Observable<AdminUser> {
    return this.http.put<AdminUser>(`${this.base}/users/${id}`, body);
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/users/${id}`);
  }

  resetPassword(id: number): Observable<{ temporaryPassword: string }> {
    return this.http.post<{ temporaryPassword: string }>(`${this.base}/users/${id}/reset-password`, {});
  }

  activate(id: number): Observable<AdminUser> {
    return this.http.post<AdminUser>(`${this.base}/users/${id}/activate`, {});
  }

  idDocumentUrl(userId: number): string {
    return `${this.base}/users/${userId}/id-document`;
  }

  // ---- categorii ----
  categories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.base}/categories`);
  }

  createCategory(c: { name: string; description: string | null }): Observable<Category> {
    return this.http.post<Category>(`${this.base}/categories`, c);
  }

  updateCategory(id: number, c: { name: string; description: string | null }): Observable<Category> {
    return this.http.put<Category>(`${this.base}/categories/${id}`, c);
  }

  uploadCategoryBanner(id: number, file: File): Observable<Category> {
    const form = new FormData();
    form.append('file', file);
    return this.http.put<Category>(`${this.base}/categories/${id}/banner`, form);
  }

  deleteCategoryBanner(id: number): Observable<Category> {
    return this.http.delete<Category>(`${this.base}/categories/${id}/banner`);
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/categories/${id}`);
  }

  // ---- carti ----
  books(query: string, page: number, size = 10): Observable<Page<Book>> {
    const params = new HttpParams().set('query', query).set('page', page).set('size', size);
    return this.http.get<Page<Book>>(`${this.base}/books`, { params });
  }

  createBook(b: BookRequest): Observable<Book> {
    return this.http.post<Book>(`${this.base}/books`, b);
  }

  updateBook(id: number, b: BookRequest): Observable<Book> {
    return this.http.put<Book>(`${this.base}/books/${id}`, b);
  }

  deleteBook(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/books/${id}`);
  }

  uploadCover(id: number, file: File): Observable<Book> {
    const form = new FormData();
    form.append('file', file);
    return this.http.put<Book>(`${this.base}/books/${id}/cover`, form);
  }

  uploadPdf(id: number, file: File): Observable<Book> {
    const form = new FormData();
    form.append('file', file);
    return this.http.put<Book>(`${this.base}/books/${id}/pdf`, form);
  }

  deleteCover(id: number): Observable<Book> {
    return this.http.delete<Book>(`${this.base}/books/${id}/cover`);
  }

  deletePdf(id: number): Observable<Book> {
    return this.http.delete<Book>(`${this.base}/books/${id}/pdf`);
  }

  // ---- imprumuturi ----
  loans(status: string, page: number, size = 15): Observable<Page<Loan>> {
    const params = new HttpParams().set('status', status).set('page', page).set('size', size);
    return this.http.get<Page<Loan>>(`${this.base}/loans`, { params });
  }

  /** Alocarea se face doar pe baza unei cereri in asteptare. */
  allocate(requestId: number, loanDate?: string, dueDate?: string): Observable<Loan> {
    return this.http.post<Loan>(`${this.base}/loans`, { requestId, loanDate: loanDate || null, dueDate: dueDate || null })
      .pipe(tap(() => this.refreshPending()));
  }

  loan(id: number): Observable<Loan> {
    return this.http.get<Loan>(`${this.base}/loans/${id}`);
  }

  payPenalty(loanId: number, method: 'CASH' | 'CARD'): Observable<Loan> {
    return this.http.post<Loan>(`${this.base}/loans/${loanId}/pay`, { method });
  }

  giveBack(loanId: number, returnDate?: string): Observable<Loan> {
    return this.http.post<Loan>(`${this.base}/loans/${loanId}/return`, { returnDate: returnDate || null });
  }
}
