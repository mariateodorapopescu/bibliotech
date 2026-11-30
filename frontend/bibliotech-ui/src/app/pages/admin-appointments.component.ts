import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ToastService } from '../core/toast.service';
import { errorMessage } from '../core/api';
import { AppointmentService } from '../core/appointment.service';
import { Appointment } from '../core/models';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-admin-appointments',
  imports: [FormsModule, RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h2 class="h4 mb-1"><i class="bi bi-calendar-check text-primary"></i> Programări pentru returnare</h2>
    <p class="text-muted small">Membrii cer o oră la care vin să returneze cartea. Confirmă („te așteptăm”) sau respinge cu un motiv. Când primești cartea, programarea se închide singură.</p>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

    <div class="btn-group mb-3">
      @for (f of filters; track f.value) {
        <button class="btn btn-outline-primary" [class.active]="filter === f.value" (click)="filter = f.value">{{ f.label }}</button>
      }
    </div>

    @if (shown().length === 0) {
      <p class="text-muted">Nu există programări în această categorie.</p>
    } @else {
      <div class="table-responsive">
        <table class="table align-middle">
          <thead><tr><th>Data și ora</th><th>Membru</th><th>Carte</th><th>Bibliotecă</th><th>Scadență</th><th>Stare</th><th></th></tr></thead>
          <tbody>
            @for (a of shown(); track a.id) {
              <tr>
                <td class="text-nowrap">
                  {{ a.scheduledAt | date: 'EEE dd.MM.yyyy HH:mm' }}
                  @if (isToday(a)) { <span class="badge text-bg-primary ms-1">Azi</span> }
                </td>
                <td>{{ a.username }}</td>
                <td>{{ a.bookTitle }}</td>
                <td class="small text-muted">{{ a.libraryName }}</td>
                <td class="small">{{ a.dueDate | date: 'dd.MM.yyyy' }}
                  @if (a.loanOverdue) { <span class="badge text-bg-danger ms-1">Întârziat</span> }</td>
                <td>
                  @if (a.status === 'COMPLETED') { <span class="badge text-bg-success">Primită</span> }
                  @else if (a.status === 'REJECTED') { <span class="badge text-bg-danger">Respinsă</span><div class="small text-muted">{{ a.note }}</div> }
                  @else if (a.status === 'PENDING') { <span class="badge text-bg-warning">De confirmat</span> }
                  @else if (a.missed) { <span class="badge text-bg-warning">Nu s-a prezentat</span> }
                  @else { <span class="badge text-bg-info">Te așteptăm</span> }
                </td>
                <td class="text-end text-nowrap">
                  @if (a.status === 'PENDING') {
                    <input aria-label="Motiv (la respingere)" class="form-control form-control-sm d-inline-block mb-1" style="width:11rem" placeholder="Motiv (la respingere)" [(ngModel)]="notes[a.id]" maxlength="255" />
                    <div>
                      <button class="btn btn-sm btn-success me-1" (click)="confirm(a)">Confirmă · te așteptăm</button>
                      <button class="btn btn-sm btn-outline-danger" (click)="reject(a)">Respinge</button>
                    </div>
                  } @else if (a.status === 'CONFIRMED') {
                    <a class="btn btn-sm btn-success" [routerLink]="['/admin/loans', a.loanId, 'return']">Primește cartea</a>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class AdminAppointmentsComponent implements OnInit {
  all: Appointment[] = [];
  error = '';
  filter: 'pending' | 'upcoming' | 'today' | 'week' | 'all' = 'pending';
  notes: Record<number, string> = {};
  filters = [
    { value: 'pending' as const, label: 'De confirmat' },
    { value: 'upcoming' as const, label: 'Confirmate' },
    { value: 'today' as const, label: 'Azi' },
    { value: 'week' as const, label: 'Următoarele 7 zile' },
    { value: 'all' as const, label: 'Toate' },
  ];

  constructor(private service: AppointmentService, private toasts: ToastService) {}

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.service.forStaff().subscribe({ next: a => (this.all = a), error: e => (this.error = errorMessage(e)) });
  }

  confirm(a: Appointment): void {
    this.service.confirm(a.id).subscribe({
      next: () => { this.toasts.success('Programarea a fost confirmată.'); this.load(); },
      error: e => (this.error = errorMessage(e)),
    });
  }

  reject(a: Appointment): void {
    this.service.reject(a.id, this.notes[a.id] ?? '').subscribe({
      next: () => { this.toasts.success('Programarea a fost respinsă.'); this.load(); },
      error: e => (this.error = errorMessage(e)),
    });
  }

  isToday(a: Appointment): boolean {
    return a.scheduledAt.slice(0, 10) === new Date().toLocaleDateString('sv-SE');
  }

  shown(): Appointment[] {
    const today = new Date().toLocaleDateString('sv-SE');
    const weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 7);
    const end = weekEnd.toLocaleDateString('sv-SE');
    switch (this.filter) {
      case 'today': return this.all.filter(a => a.scheduledAt.slice(0, 10) === today);
      case 'week': return this.all.filter(a => a.scheduledAt.slice(0, 10) >= today && a.scheduledAt.slice(0, 10) <= end);
      case 'pending': return this.all.filter(a => a.status === 'PENDING');
      case 'upcoming': return this.all.filter(a => a.status === 'CONFIRMED');
      default: return this.all;
    }
  }
}
