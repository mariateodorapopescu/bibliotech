import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { errorMessage } from '../core/api';
import { AdminService } from '../core/admin.service';
import { Loan, Page } from '../core/models';
import { RouterLink } from '@angular/router';
import { PaginatorComponent } from '../shared/paginator.component';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-admin-loans',
  imports: [RouterLink, PaginatorComponent, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h2 class="h4 mb-3">Împrumuturi</h2>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

    <div class="mb-3"><a class="btn btn-primary" routerLink="/admin/loans/new"><i class="bi bi-plus-lg me-1"></i> Alocă o carte</a></div>

    <div class="btn-group mb-3">
      @for (s of statuses; track s.value) {
        <button class="btn btn-outline-primary" [class.active]="status === s.value" (click)="setStatus(s.value)">{{ s.label }}</button>
      }
    </div>

    <div class="table-responsive">
      <table class="table align-middle">
        <thead><tr><th>Utilizator</th><th>Carte</th><th>Bibliotecă</th><th>Împrumutată</th><th>Scadentă</th><th>Returnată</th><th>Stare</th><th class="text-end">Penalizare</th><th></th></tr></thead>
        <tbody>
          @for (l of result?.content ?? []; track l.id) {
            <tr>
              <td>{{ l.username }}</td>
              <td>{{ l.bookTitle }}</td>
              <td class="small text-muted">{{ l.libraryName }}</td>
              <td>{{ l.loanDate | date: 'dd.MM.yyyy' }}</td>
              <td>{{ l.dueDate | date: 'dd.MM.yyyy' }}</td>
              <td>{{ l.returnDate ? (l.returnDate | date: 'dd.MM.yyyy') : '—' }}</td>
              <td><span class="badge" [class]="l.status === 'OVERDUE' ? 'text-bg-danger' : l.status === 'ACTIVE' ? 'text-bg-primary' : 'text-bg-secondary'">{{ label(l) }}</span></td>
              <td class="text-end">
                @if (l.penalty > 0) {
                  {{ l.penalty }} lei
                  @if (l.status === 'RETURNED') {
                    <span class="badge ms-1" [class]="l.penaltyPaid ? 'text-bg-success' : 'text-bg-warning'">{{ l.penaltyPaid ? 'Achitată' : 'Neachitată' }}</span>
                  }
                } @else { — }
              </td>
              <td class="text-end">
                @if (l.status !== 'RETURNED') {
                  <a class="btn btn-sm btn-success" [routerLink]="['/admin/loans', l.id, 'return']">Returnează</a>
                } @else if (l.penalty > 0 && !l.penaltyPaid) {
                  <a class="btn btn-sm btn-warning" [routerLink]="['/admin/loans', l.id, 'payment']"><i class="bi bi-cash-coin"></i> Încasează</a>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <app-paginator [page]="result?.page ?? 0" [totalPages]="result?.totalPages ?? 0" (pageChange)="load($event)" />
  `,
})
export class AdminLoansComponent implements OnInit {
  statuses = [
    { value: 'ALL', label: 'Toate' },
    { value: 'ACTIVE', label: 'Active' },
    { value: 'OVERDUE', label: 'Întârziate' },
    { value: 'RETURNED', label: 'Returnate' },
  ];
  status = 'ACTIVE';
  result: Page<Loan> | null = null;
  error = '';

  constructor(private admin: AdminService) {}

  ngOnInit(): void {
    this.load(0);
  }

  setStatus(s: string): void { this.status = s; this.load(0); }

  load(page: number): void {
    this.admin.loans(this.status, page).subscribe({
      next: r => (this.result = r),
      error: err => (this.error = errorMessage(err)),
    });
  }

  label(l: Loan): string {
    return l.status === 'OVERDUE' ? 'Întârziat' : l.status === 'ACTIVE' ? 'Activ' : 'Returnat';
  }
}
