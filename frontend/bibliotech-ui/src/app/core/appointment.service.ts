import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from './api';
import { Appointment, Slot } from './models';

@Injectable({ providedIn: 'root' })
export class AppointmentService {
  constructor(private http: HttpClient) {}

  slots(loanId: number, date: string): Observable<Slot[]> {
    return this.http.get<Slot[]>(`${API}/loans/${loanId}/slots`, { params: { date } });
  }

  create(loanId: number, scheduledAt: string): Observable<Appointment> {
    return this.http.post<Appointment>(`${API}/loans/${loanId}/appointment`, { scheduledAt });
  }

  mine(): Observable<Appointment[]> {
    return this.http.get<Appointment[]>(`${API}/me/appointments`);
  }

  cancel(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${API}/appointments/${id}`);
  }

  pickupSlots(libraryId: number, date: string): Observable<Slot[]> {
    return this.http.get<Slot[]>(`${API}/libraries/${libraryId}/pickup-slots`, { params: { date } });
  }

  confirm(id: number): Observable<Appointment> {
    return this.http.post<Appointment>(`${API}/admin/appointments/${id}/confirm`, {});
  }

  reject(id: number, note: string): Observable<Appointment> {
    return this.http.post<Appointment>(`${API}/admin/appointments/${id}/reject`, { note });
  }

  pendingCount(): Observable<{ count: number }> {
    return this.http.get<{ count: number }>(`${API}/admin/appointments/pending-count`);
  }

  forStaff(): Observable<Appointment[]> {
    return this.http.get<Appointment[]>(`${API}/admin/appointments`);
  }
}
