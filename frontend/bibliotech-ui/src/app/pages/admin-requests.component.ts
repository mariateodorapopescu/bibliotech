import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { errorMessage } from '../core/api';
import { AdminService } from '../core/admin.service';
import { celebrate } from '../core/confetti';
import { ToastService } from '../core/toast.service';
import { LoanRequestItem, Page } from '../core/models';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PaginatorComponent } from '../shared/paginator.component';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-admin-requests',
  imports: [FormsModule, RouterLink, PaginatorComponent, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h2 class="h4 mb-3">Cereri de împrumut</h2>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

    <div class="btn-group mb-3">
      @for (s of statuses; track s.value) {
        <button class="btn btn-outline-primary" [class.active]="status === s.value" (click)="setStatus(s.value)">{{ s.label }}</button>
      }
    </div>

    @if ((result?.content ?? []).length === 0) {
      <p class="text-muted">Nu există cereri în această categorie.</p>
    } @else {
      <div class="table-responsive">
        <table class="table align-middle">
          <thead><tr><th>Membru</th><th>Carte</th><th>Bibliotecă</th><th>Cerută la</th><th>Ridicare</th><th>Stare</th><th>Motiv</th><th></th></tr></thead>
          <tbody>
            @for (r of result?.content ?? []; track r.id) {
              <tr>
                <td>{{ r.username }}</td>
                <td>{{ r.bookTitle }}</td>
                <td class="small text-muted">{{ r.libraryName }}</td>
                <td>{{ r.createdAt | date: 'dd.MM.yyyy HH:mm' }}</td>
                <td class="small">{{ r.pickupAt ? (r.pickupAt | date: 'EEE dd.MM HH:mm') : '—' }}</td>
                <td>
                  <span class="badge" [class]="r.status === 'PENDING' ? 'text-bg-warning' : r.status === 'APPROVED' ? 'text-bg-success' : 'text-bg-danger'">
                    {{ r.status === 'PENDING' ? 'În așteptare' : r.status === 'APPROVED' ? 'Aprobată' : 'Respinsă' }}
                  </span>
                </td>
                <td class="small">
                  @if (r.status === 'PENDING') {
                    <input aria-label="Motiv (opțional, la respingere)" class="form-control form-control-sm" placeholder="Motiv (opțional, la respingere)" [(ngModel)]="notes[r.id]" maxlength="255" />
                  } @else { {{ r.adminNote || '—' }} }
                </td>
                <td class="text-end text-nowrap">
                  @if (r.status === 'PENDING') {
                    <button class="btn btn-sm btn-success me-1" (click)="approve(r)">{{ r.pickupAt ? 'Aprobă · te așteptăm' : 'Aprobă' }}</button>
                    <a class="btn btn-sm btn-outline-primary me-1" routerLink="/admin/loans/new" [queryParams]="{ requestId: r.id }">Alege datele</a>
                    <button class="btn btn-sm btn-outline-danger" (click)="reject(r)">Respinge</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
    <app-paginator [page]="result?.page ?? 0" [totalPages]="result?.totalPages ?? 0" (pageChange)="load($event)" />
  `,
})
export class AdminRequestsComponent implements OnInit {
  statuses = [
    { value: 'PENDING', label: 'În așteptare' },
    { value: 'APPROVED', label: 'Aprobate' },
    { value: 'REJECTED', label: 'Respinse' },
    { value: 'ALL', label: 'Toate' },
  ];
  status = 'PENDING';
  result: Page<LoanRequestItem> | null = null;
  notes: Record<number, string> = {};
  error = '';

  constructor(private admin: AdminService, private toasts: ToastService) {}

  ngOnInit(): void { this.load(0); }

  setStatus(s: string): void { this.status = s; this.load(0); }

  load(page: number): void {
    this.admin.requests(this.status, page).subscribe({
      next: r => { this.result = r; this.error = ''; },
      error: err => (this.error = errorMessage(err)),
    });
  }

  approve(r: LoanRequestItem): void {
    this.error = '';
    this.admin.approveRequest(r.id).subscribe({
      next: () => {
        celebrate();
        this.toasts.success(`Cerere aprobată: „${r.bookTitle}” pentru ${r.username}.`);
        this.load(this.result?.page ?? 0);
      },
      error: err => (this.error = errorMessage(err)),
    });
  }

  reject(r: LoanRequestItem): void {
    this.error = '';
    this.admin.rejectRequest(r.id, this.notes[r.id] ?? '').subscribe({
      next: () => { this.toasts.info('Cererea a fost respinsă.'); this.load(this.result?.page ?? 0); },
      error: err => (this.error = errorMessage(err)),
    });
  }
}
