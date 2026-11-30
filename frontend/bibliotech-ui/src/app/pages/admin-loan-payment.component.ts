import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { errorMessage } from '../core/api';
import { AdminService } from '../core/admin.service';
import { ToastService } from '../core/toast.service';
import { celebrate } from '../core/confetti';
import { Loan } from '../core/models';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';

/**
 * Casa de marcat: incasarea penalizarii dupa returnare (/admin/loans/:id/payment).
 * Este o simulare: aplicatia nu proceseaza plati reale, doar inregistreaza suma si metoda
 * (numerar sau card la POS-ul bibliotecii) si emite un bon.
 */
@Component({
  selector: 'app-admin-loan-payment',
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <a routerLink="/admin/loans" class="text-decoration-none small d-print-none"><i class="bi bi-arrow-left"></i> Înapoi la împrumuturi</a>
    <h2 class="h4 mt-2 mb-3 d-print-none"><i class="bi bi-receipt"></i> Casa de marcat</h2>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

    @if (loan) {
      @if (loan.penaltyPaid) {
        <div class="card shadow-sm" style="max-width: 460px" id="bon"><div class="card-body">
          <div class="text-center mb-3">
            <div class="fw-bold">BiblioTech</div>
            <div class="small text-muted">Bon de plată penalizare</div>
          </div>
          <table class="table table-sm table-borderless mb-2"><tbody>
            <tr><td class="text-muted">Bon nr.</td><td class="text-end">PEN-{{ loan.id }}</td></tr>
            <tr><td class="text-muted">Data</td><td class="text-end">{{ loan.penaltyPaidAt | date: 'dd.MM.yyyy HH:mm' }}</td></tr>
            <tr><td class="text-muted">Cititor</td><td class="text-end">{{ loan.username }}</td></tr>
            <tr><td class="text-muted">Carte</td><td class="text-end">{{ loan.bookTitle }}</td></tr>
            <tr><td class="text-muted">Metodă</td><td class="text-end">{{ loan.paymentMethod === 'CARD' ? 'Card' : 'Numerar' }}</td></tr>
          </tbody></table>
          <div class="d-flex justify-content-between border-top pt-2 fs-5"><span>TOTAL ACHITAT</span><strong>{{ loan.penalty }} lei</strong></div>
        </div></div>
        <div class="mt-3 d-flex gap-2 d-print-none">
          <button class="btn btn-outline-secondary" (click)="print()"><i class="bi bi-printer"></i> Tipărește bonul</button>
          <a class="btn btn-primary" routerLink="/admin/loans">Gata</a>
        </div>
      } @else if (!loan.returnDate) {
        <div class="alert alert-warning" role="alert">Cartea nu a fost încă returnată. Marchează mai întâi returnarea.
          <a [routerLink]="['/admin/loans', loan.id, 'return']" class="alert-link">Returnează</a></div>
      } @else if (loan.penalty <= 0) {
        <div class="alert alert-info" role="status">Nu există penalizare de achitat pentru acest împrumut.</div>
      } @else {
        <div class="card shadow-sm" style="max-width: 560px"><div class="card-body">
          <table class="table table-sm table-borderless mb-3"><tbody>
            <tr><td class="text-muted">Cititor</td><td class="text-end">{{ loan.username }}</td></tr>
            <tr><td class="text-muted">Carte</td><td class="text-end">{{ loan.bookTitle }}</td></tr>
            <tr><td class="text-muted">Termen</td><td class="text-end">{{ loan.dueDate | date: 'dd.MM.yyyy' }}</td></tr>
            <tr><td class="text-muted">Returnată la</td><td class="text-end">{{ loan.returnDate | date: 'dd.MM.yyyy' }}</td></tr>
            <tr><td class="text-muted">Zile de întârziere</td><td class="text-end">{{ loan.daysLate }}</td></tr>
            <tr><td class="text-muted">Tarif pe zi</td><td class="text-end">{{ perDay }} lei</td></tr>
          </tbody></table>
          <div class="d-flex justify-content-between border-top pt-2 mb-3 fs-5"><span>De plată</span><strong>{{ loan.penalty }} lei</strong></div>

          <div class="mb-3">
            <div class="form-label">Metoda de plată</div>
            <div class="btn-group w-100" role="group">
              <button type="button" class="btn" [class.btn-primary]="method === 'CASH'" [class.btn-outline-primary]="method !== 'CASH'" (click)="method = 'CASH'">
                <i class="bi bi-cash"></i> Numerar</button>
              <button type="button" class="btn" [class.btn-primary]="method === 'CARD'" [class.btn-outline-primary]="method !== 'CARD'" (click)="method = 'CARD'">
                <i class="bi bi-credit-card"></i> Card (POS)</button>
            </div>
          </div>
          <div class="d-flex gap-2">
            <button class="btn btn-success" (click)="pay()" [disabled]="saving">{{ saving ? 'Se înregistrează…' : 'Încasează ' + loan.penalty + ' lei' }}</button>
            <a class="btn btn-outline-secondary" routerLink="/admin/loans">Plătește mai târziu</a>
          </div>
          <p class="text-muted small mt-3 mb-0">Aplicația înregistrează plata făcută la bibliotecă; nu procesează bani în mod real.</p>
        </div></div>
      }
    }
  `,
})
export class AdminLoanPaymentComponent implements OnInit {
  loan: Loan | null = null;
  method: 'CASH' | 'CARD' = 'CASH';
  perDay = 0;
  error = '';
  saving = false;

  constructor(private route: ActivatedRoute, private admin: AdminService, private toasts: ToastService, private router: Router) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.admin.loan(id).subscribe({
      next: l => { this.loan = l; this.perDay = l.daysLate > 0 ? l.penalty / l.daysLate : 0; },
      error: e => (this.error = errorMessage(e)),
    });
  }

  pay(): void {
    if (!this.loan) { return; }
    this.error = ''; this.saving = true;
    this.admin.payPenalty(this.loan.id, this.method).subscribe({
      next: l => { this.loan = l; this.saving = false; this.toasts.success('Plata a fost înregistrată.'); celebrate(); },
      error: err => { this.saving = false; this.error = errorMessage(err); },
    });
  }

  print(): void { window.print(); }
}
