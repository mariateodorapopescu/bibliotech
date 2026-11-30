import { FormGuardDirective } from '../shared/form-guard.directive';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { errorMessage } from '../core/api';
import { AdminService } from '../core/admin.service';
import { celebrate } from '../core/confetti';
import { ToastService } from '../core/toast.service';
import { LoanRequestItem } from '../core/models';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';

function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * UC10: alocarea unui imprumut (/admin/loans/new). O carte se aloca doar pe baza unei cereri
 * a membrului, aflata in asteptare: fara cerere nu exista imprumut.
 */
@Component({
  selector: 'app-admin-loan-new',
  imports: [FormGuardDirective, FormsModule, RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <a routerLink="/admin/loans" class="text-decoration-none small"><i class="bi bi-arrow-left"></i> Înapoi la împrumuturi</a>
    <h2 class="h4 mt-2 mb-3">Alocă un împrumut</h2>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }
    @if (loaded && requests.length === 0) {
      <div class="alert alert-info" style="max-width: 720px" role="status">
        Nu există cereri de împrumut în așteptare. O carte se poate aloca doar după ce un membru a cerut-o.
        <a routerLink="/admin/requests" class="alert-link">Vezi cererile</a>
      </div>
    } @else if (loaded) {
      <div class="card shadow-sm" style="max-width: 720px"><div class="card-body">
        <form btFormGuard (ngSubmit)="save()" #f="ngForm" class="row g-3">
          <div class="col-12">
            <label class="form-label">Cerere în așteptare</label>
            <select class="form-select" name="request" [(ngModel)]="requestId" required>
              <option [ngValue]="null" disabled>Alege cererea…</option>
              @for (r of requests; track r.id) {
                <option [ngValue]="r.id">{{ r.username }} — {{ r.bookTitle }} (cerută {{ r.createdAt | date: 'dd.MM.yyyy' }})</option>
              }
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label">Data împrumutului</label>
            <input class="form-control" type="date" name="loanDate" [(ngModel)]="loanDate" required />
          </div>
          <div class="col-md-6">
            <label class="form-label">Data restituirii</label>
            <input class="form-control" type="date" name="dueDate" [(ngModel)]="dueDate" required [min]="loanDate" />
          </div>
          <div class="col-12 d-flex gap-2">
            <button class="btn btn-primary" type="submit" [disabled]="saving">{{ saving ? 'Se salvează…' : 'Aprobă și alocă' }}</button>
            <a class="btn btn-outline-secondary" routerLink="/admin/loans">Anulează</a>
          </div>
        </form>
      </div></div>
    }
  `,
})
export class AdminLoanNewComponent implements OnInit {
  requests: LoanRequestItem[] = [];
  loaded = false;
  requestId: number | null = null;
  loanDate = iso(new Date());
  dueDate = iso(new Date(Date.now() + 14 * 86400000));
  error = '';
  saving = false;

  constructor(private admin: AdminService, private toasts: ToastService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    const wanted = Number(this.route.snapshot.queryParamMap.get('requestId')) || null;
    this.admin.requests('PENDING', 0).subscribe({
      next: r => {
        this.requests = r.content;
        this.requestId = wanted !== null && r.content.some(x => x.id === wanted) ? wanted : null;
        this.loaded = true;
      },
      error: e => { this.loaded = true; this.error = errorMessage(e); },
    });
  }

  save(): void {
    if (this.requestId === null) { return; }
    this.error = ''; this.saving = true;
    this.admin.allocate(this.requestId, this.loanDate, this.dueDate).subscribe({
      next: l => {
        celebrate();
        this.toasts.success(`Alocat: „${l.bookTitle}” pentru ${l.username}, scadent la ${l.dueDate}.`);
        this.router.navigate(['/admin/loans']);
      },
      error: err => { this.saving = false; this.error = errorMessage(err); },
    });
  }
}
