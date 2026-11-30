import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { errorMessage } from '../core/api';
import { AdminService } from '../core/admin.service';
import { ToastService } from '../core/toast.service';
import { Loan } from '../core/models';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';

function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** UC11: ecranul de marcare a unei carti ca returnata (/admin/loans/:id/return). */
@Component({
  selector: 'app-admin-loan-return',
  imports: [FormsModule, RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <a routerLink="/admin/loans" class="text-decoration-none small"><i class="bi bi-arrow-left"></i> Înapoi la împrumuturi</a>
    <h2 class="h4 mt-2 mb-3">Marchează o carte ca returnată</h2>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }
    @if (loan) {
      <div class="card shadow-sm" style="max-width: 720px"><div class="card-body">
        <table class="table table-sm table-borderless mb-3">
          <tbody>
            <tr><th class="text-muted fw-normal pe-4">Utilizator</th><td>{{ loan.username }}</td></tr>
            <tr><th class="text-muted fw-normal pe-4">Carte</th><td>{{ loan.bookTitle }}</td></tr>
            <tr><th class="text-muted fw-normal pe-4">Împrumutată la</th><td>{{ loan.loanDate | date: 'dd.MM.yyyy' }}</td></tr>
            <tr><th class="text-muted fw-normal pe-4">Termen</th><td>{{ loan.dueDate | date: 'dd.MM.yyyy' }}</td></tr>
          </tbody>
        </table>
        @if (loan.returnDate) {
          <div class="alert alert-info mb-0" role="status">Cartea a fost deja returnată la {{ loan.returnDate | date: 'dd.MM.yyyy' }}.
            @if (loan.penalty > 0 && !loan.penaltyPaid) {
              <a [routerLink]="['/admin/loans', loan.id, 'payment']" class="alert-link ms-1">Încasează penalizarea</a>
            }
          </div>
        } @else {
          <p class="text-muted small">Dacă cartea a fost returnată după termen, penalizarea se calculează o singură dată, la confirmare,
            și apoi poate fi încasată la casa de marcat.</p>
          <form (ngSubmit)="confirm()" class="row g-3 align-items-end">
            <div class="col-md-6">
              <label class="form-label">Data returnării</label>
              <input class="form-control" type="date" name="returnDate" [(ngModel)]="returnDate" required [min]="loan.loanDate" />
            </div>
            <div class="col-md-6 d-flex gap-2">
              <button class="btn btn-success" type="submit" [disabled]="saving">{{ saving ? 'Se salvează…' : 'Confirmă returnarea' }}</button>
              <a class="btn btn-outline-secondary" routerLink="/admin/loans">Anulează</a>
            </div>
          </form>
        }
      </div></div>
    }
  `,
})
export class AdminLoanReturnComponent implements OnInit {
  loan: Loan | null = null;
  returnDate = iso(new Date());
  error = '';
  saving = false;

  constructor(private route: ActivatedRoute, private admin: AdminService, private toasts: ToastService, private router: Router) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.admin.loan(id).subscribe({ next: l => (this.loan = l), error: e => (this.error = errorMessage(e)) });
  }

  confirm(): void {
    if (!this.loan) { return; }
    this.error = ''; this.saving = true;
    this.admin.giveBack(this.loan.id, this.returnDate).subscribe({
      next: l => {
        if (l.penalty > 0) {
          this.toasts.info(`„${l.bookTitle}” a fost returnată cu ${l.daysLate} zile întârziere. Continuă cu plata penalizării.`);
          this.router.navigate(['/admin/loans', l.id, 'payment']);
        } else {
          this.toasts.success(`„${l.bookTitle}” a fost returnată.`);
          this.router.navigate(['/admin/loans']);
        }
      },
      error: err => { this.saving = false; this.error = errorMessage(err); },
    });
  }
}
