import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { errorMessage } from '../core/api';
import { LoanService } from '../core/loan.service';
import { Appointment, Loan, LoanRequestItem, Slot } from '../core/models';
import { AppointmentService } from '../core/appointment.service';
import { ToastService } from '../core/toast.service';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-my-loans',
  imports: [FormsModule, RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h1 class="h4 mb-3">Împrumuturile mele</h1>
    @if (error) {
      <div class="alert alert-danger" role="alert">{{ error }}</div>
    }
    @if (scheduling) {
      <div class="card card-body mb-3">
        <div class="d-flex justify-content-between align-items-start">
          <h3 class="h6 mb-1"><i class="bi bi-calendar-check text-primary"></i> Programează returul: {{ scheduling.bookTitle }}</h3>
          <button type="button" class="btn-close" aria-label="Închide" (click)="closeScheduler()"></button>
        </div>
        <p class="small text-muted mb-3">La {{ scheduling.libraryName }}. Luni–sâmbătă, între 09:00 și 17:30, în următoarele 3 săptămâni. Între paranteze: locuri libere.</p>
        <div class="row g-2 mb-3">
          <div class="col-sm-4">
            <label class="form-label small mb-1">Ziua</label>
            <input type="date" class="form-control" [min]="minDate" [max]="maxDate" [(ngModel)]="date" (ngModelChange)="loadSlots()" />
          </div>
        </div>
        @if (slotsError) { <div class="alert alert-danger py-2" role="alert">{{ slotsError }}</div> }
        @if (slots.length === 0 && !loadingSlots && date) {
          <p class="text-muted small">Biblioteca nu primește cărți în ziua aleasă (duminica este închis). Alege altă zi.</p>
        }
        <div class="mb-3">
          @for (sl of slots; track sl.time) {
            <button type="button" class="btn btn-sm me-1 mb-1" [class]="selected === sl.time ? 'btn-primary' : 'btn-outline-primary'"
                    [disabled]="!sl.available" (click)="selected = sl.time">
              {{ sl.time }} <span class="small opacity-75">({{ sl.free }})</span>
            </button>
          }
        </div>
        <div>
          <button class="btn btn-gradient" [disabled]="!selected || saving" (click)="confirm()">
            {{ saving ? 'Se trimite…' : (apptOf(scheduling.id) ? 'Cere mutarea' : 'Trimite cererea de programare') }}
          </button>
        </div>
      </div>
    }
    @if (loadingLoans) {
      <div class="card card-body" aria-busy="true" aria-label="Se încarcă împrumuturile">
        <div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line short"></div>
      </div>
    } @else if (loans.length === 0 && !error) {
      <div class="empty-state card">
        <i class="bi bi-bookmark-heart" aria-hidden="true"></i>
        <p>Nu ai niciun împrumut încă. Alege o carte din catalog și cere-o la bibliotecă.</p>
        <div><a class="btn btn-primary" routerLink="/books">Caută în catalog</a></div>
      </div>
    } @else {
      <div class="table-responsive">
        <table class="table table-stack align-middle">
          <caption class="visually-hidden">Lista împrumuturilor tale</caption>
          <thead>
            <tr><th>Carte</th><th>Bibliotecă</th><th>Împrumutată</th><th>Scadentă</th><th>Returnată</th><th>Stare</th><th>Returnare la bibliotecă</th><th class="text-end">Penalizare</th></tr>
          </thead>
          <tbody>
            @for (l of loans; track l.id) {
              <tr>
                <td data-label="Carte"><a [routerLink]="['/books', l.bookId]">{{ l.bookTitle }}</a></td>
                <td class="small text-muted" data-label="Bibliotecă">{{ l.libraryName }}</td>
                <td data-label="Împrumutată">{{ l.loanDate | date: 'dd.MM.yyyy' }}</td>
                <td data-label="Scadentă">{{ l.dueDate | date: 'dd.MM.yyyy' }}</td>
                <td data-label="Returnată">{{ l.returnDate ? (l.returnDate | date: 'dd.MM.yyyy') : '—' }}</td>
                <td data-label="Stare">
                  <span class="badge"
                        [class]="l.status === 'OVERDUE' ? 'text-bg-danger' : l.status === 'ACTIVE' ? 'text-bg-primary' : 'text-bg-secondary'">
                    {{ label(l) }}
                  </span>
                </td>
                <td class="small" data-label="Returnare la bibliotecă">
                  @if (l.status !== 'RETURNED') {
                    @if (apptOf(l.id); as a) {
                      @if (a.status === 'CONFIRMED') {
                        <span class="badge text-bg-success"><i class="bi bi-check2-circle"></i> Te așteptăm · {{ a.scheduledAt | date: 'dd.MM.yyyy HH:mm' }}</span>
                      } @else {
                        <span class="badge text-bg-warning"><i class="bi bi-hourglass-split"></i> Cerere trimisă · {{ a.scheduledAt | date: 'dd.MM.yyyy HH:mm' }}</span>
                      }
                      <div class="mt-1">
                        <button class="btn btn-sm btn-outline-primary me-1" (click)="openScheduler(l)">Schimbă</button>
                        <button class="btn btn-sm btn-outline-danger" (click)="cancelAppt(a)">Anulează</button>
                      </div>
                    } @else {
                      @if (rejectedOf(l.id); as r) {
                        <div class="text-danger mb-1"><i class="bi bi-x-circle"></i> Programarea din {{ r.scheduledAt | date: 'dd.MM HH:mm' }} a fost respinsă{{ r.note ? ': ' + r.note : '' }}</div>
                      }
                      <button class="btn btn-sm btn-outline-primary" (click)="openScheduler(l)"><i class="bi bi-calendar-plus"></i> Programează returul</button>
                    }
                  } @else { — }
                </td>
                <td class="text-end" data-label="Penalizare">{{ l.penalty > 0 ? (l.penalty + ' lei (' + l.daysLate + ' zile)') : '—' }}
                  @if (l.status === 'RETURNED' && l.penalty > 0) {
                    <span class="badge ms-1" [class]="l.penaltyPaid ? 'text-bg-success' : 'text-bg-warning'">{{ l.penaltyPaid ? 'Achitată' : 'De achitat la bibliotecă' }}</span>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }

    <h2 class="h4 mt-5 mb-3">Cererile mele</h2>
    @if (loadingReq) {
      <div class="card card-body" aria-busy="true" aria-label="Se încarcă cererile">
        <div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line short"></div>
      </div>
    } @else if (requests.length === 0) {
      <div class="empty-state card">
        <i class="bi bi-inbox" aria-hidden="true"></i>
        <p>Nu ai nicio cerere de împrumut. O poți face din pagina fiecărei cărți.</p>
        <div><a class="btn btn-soft" routerLink="/books">Vezi catalogul</a></div>
      </div>
    } @else {
      <div class="table-responsive">
        <table class="table table-stack align-middle">
          <caption class="visually-hidden">Cererile tale de împrumut</caption>
          <thead><tr><th>Carte</th><th>Bibliotecă</th><th>Cerută la</th><th>Ridicare</th><th>Stare</th><th>Mesaj</th></tr></thead>
          <tbody>
            @for (r of requests; track r.id) {
              <tr>
                <td data-label="Carte"><a [routerLink]="['/books', r.bookId]">{{ r.bookTitle }}</a></td>
                <td class="small text-muted" data-label="Bibliotecă">{{ r.libraryName }}</td>
                <td data-label="Cerută la">{{ r.createdAt | date: 'dd.MM.yyyy HH:mm' }}</td>
                <td class="small" data-label="Ridicare">{{ r.pickupAt ? (r.pickupAt | date: 'dd.MM.yyyy HH:mm') : '—' }}</td>
                <td data-label="Stare">
                  <span class="badge" [class]="r.status === 'PENDING' ? 'text-bg-warning' : r.status === 'APPROVED' ? 'text-bg-success' : 'text-bg-danger'">
                    {{ r.status === 'PENDING' ? 'În așteptare' : r.status === 'APPROVED' ? 'Aprobată' : 'Respinsă' }}
                  </span>
                </td>
                <td class="text-muted small" data-label="Mesaj">{{ r.status === 'APPROVED' ? (r.pickupAt ? 'Te așteptăm să ridici cartea.' : 'Ridic-o de la bibliotecă.') : (r.adminNote || '') }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class MyLoansComponent implements OnInit {
  loans: Loan[] = [];
  requests: LoanRequestItem[] = [];
  error = '';
  loadingLoans = true;
  loadingReq = true;

  appointments: Appointment[] = [];
  scheduling: Loan | null = null;
  date = '';
  minDate = '';
  maxDate = '';
  slots: Slot[] = [];
  selected = '';
  loadingSlots = false;
  slotsError = '';
  saving = false;

  constructor(private service: LoanService, private appts: AppointmentService, private toasts: ToastService) {}

  ngOnInit(): void {
    this.service.myLoans().subscribe({
      next: l => { this.loans = l; this.loadingLoans = false; },
      error: err => { this.error = errorMessage(err); this.loadingLoans = false; },
    });
    this.service.myRequests().subscribe({ next: r => { this.requests = r; this.loadingReq = false; }, error: () => (this.loadingReq = false) });
    this.loadAppointments();
  }

  private loadAppointments(): void {
    this.appts.mine().subscribe({ next: a => (this.appointments = a), error: () => (this.appointments = []) });
  }

  /** Programarea activa (ceruta sau confirmata) a unui imprumut. */
  apptOf(loanId: number): Appointment | undefined {
    return this.appointments.find(a => a.loanId === loanId && (a.status === 'PENDING' || a.status === 'CONFIRMED'));
  }

  /** Ultima programare respinsa, daca nu exista una activa mai noua. */
  rejectedOf(loanId: number): Appointment | undefined {
    const last = this.appointments.find(a => a.loanId === loanId && a.status !== 'CANCELLED');
    return last && last.status === 'REJECTED' ? last : undefined;
  }

  private iso(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  openScheduler(l: Loan): void {
    this.scheduling = l;
    const today = new Date();
    const max = new Date();
    max.setDate(max.getDate() + 21);
    this.minDate = this.iso(today);
    this.maxDate = this.iso(max);
    // prima zi deschisa: azi sau, daca e duminica, maine
    const first = new Date();
    if (first.getDay() === 0) { first.setDate(first.getDate() + 1); }
    this.date = this.iso(first);
    this.selected = '';
    this.loadSlots();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  closeScheduler(): void {
    this.scheduling = null;
    this.slots = [];
    this.selected = '';
  }

  loadSlots(): void {
    if (!this.scheduling || !this.date) { return; }
    this.slotsError = '';
    this.selected = '';
    this.loadingSlots = true;
    this.appts.slots(this.scheduling.id, this.date).subscribe({
      next: s => { this.slots = s; this.loadingSlots = false; },
      error: err => { this.slots = []; this.loadingSlots = false; this.slotsError = errorMessage(err); },
    });
  }

  confirm(): void {
    if (!this.scheduling || !this.selected) { return; }
    this.saving = true;
    this.appts.create(this.scheduling.id, `${this.date}T${this.selected}:00`).subscribe({
      next: () => {
        this.saving = false;
        this.toasts.success('Cererea de programare a fost trimisă. Bibliotecarul o confirmă în curând.');
        this.closeScheduler();
        this.loadAppointments();
      },
      error: err => { this.saving = false; this.slotsError = errorMessage(err); this.loadSlots(); },
    });
  }

  cancelAppt(a: Appointment): void {
    this.appts.cancel(a.id).subscribe({
      next: () => { this.toasts.success('Programarea a fost anulată.'); this.loadAppointments(); },
      error: err => (this.error = errorMessage(err)),
    });
  }

  label(l: Loan): string {
    return l.status === 'OVERDUE' ? 'Întârziat' : l.status === 'ACTIVE' ? 'Activ' : 'Returnat';
  }
}
