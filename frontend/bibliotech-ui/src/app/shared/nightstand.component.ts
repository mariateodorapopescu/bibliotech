import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { errorMessage } from '../core/api';
import { BookService } from '../core/book.service';
import { LoanService } from '../core/loan.service';
import { Book, Loan } from '../core/models';
import { ReadingService } from '../core/reading.service';
import { ToastService } from '../core/toast.service';
import { Book3dComponent, cota } from './book3d.component';

interface NsItem {
  loan: Loan;
  book: Book;
  /** pagina curenta (1..total); la cartile fara numar de pagini lucram in procente, cu total = 100 */
  page: number;
  total: number;
  /** true cand totalul e numarul real de pagini */
  pages: boolean;
}

/**
 * „Pe noptieră acum”: cărțile aflate la tine. Progresul vine din estimarea cititorului PDF (cărți cu PDF)
 * sau din ce marchează utilizatorul (cărți fără PDF) — în ambele cazuri se citește și se salvează prin același endpoint.
 */
@Component({
  selector: 'app-nightstand',
  imports: [RouterLink, Book3dComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h2 class="h5 mb-3"><i class="bi bi-journal-bookmark text-primary" aria-hidden="true"></i> Pe noptieră acum</h2>
    <p class="text-muted small mb-3">Cărțile pe care le ai împrumutate în acest moment.</p>
    @if (loaded && items.length === 0) {
      <p class="text-muted">Nu ai nicio carte împrumutată momentan. <a routerLink="/books">Alege una din catalog</a>.</p>
    }
    <div class="ns-grid mb-4">
      @for (it of items; track it.loan.id; let i = $index) {
        <article class="ns-card enter" [style.--i]="i">
          <a class="ns-book" [routerLink]="['/books', it.book.id]" [attr.aria-label]="'Deschide ' + it.book.title">
            <app-book-3d [book]="it.book" size="sm" />
          </a>
          <div class="ns-info">
            <p class="ns-meta">{{ code(it.book.id) }} · {{ it.book.categoryName }}</p>
            <h3 class="ns-title">{{ it.book.title }}</h3>
            <p class="ns-author">{{ it.book.authors.join(', ') }}</p>
            <p class="ns-due" [class.late]="it.loan.status === 'OVERDUE'">{{ dueText(it.loan) }}</p>
            <div class="ns-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="pct(it)" [attr.aria-label]="'Progres la ' + it.book.title">
              <span [style.width.%]="pct(it)"></span>
            </div>
            <p class="ns-prog">{{ progText(it) }}</p>
            @if (it.book.hasPdf) {
              <div class="ns-actions">
                <a class="btn btn-primary btn-sm" [routerLink]="['/books', it.book.id, 'read']"><i class="bi bi-book me-1" aria-hidden="true"></i> Continuă lectura</a>
                <span class="small text-muted">Progresul se calculează din cititorul PDF.</span>
              </div>
            } @else {
              <label class="ns-range">
                <span class="visually-hidden">{{ it.pages ? 'Pagina la care ai ajuns' : 'Cât ai citit, în procente' }}</span>
                <input type="range" min="1" [max]="it.total" step="1" [value]="it.page" (input)="onInput(it, $event)" (change)="save(it)" />
              </label>
              <div class="ns-actions">
                <button type="button" class="btn btn-outline-primary btn-sm" [disabled]="it.page >= it.total" (click)="bump(it)">+{{ step(it) }} {{ it.pages ? 'pagini' : '%' }}</button>
                <span class="small text-muted">Marchezi tu cât ai citit.</span>
              </div>
            }
          </div>
        </article>
      }
    </div>
  `,
})
export class NightstandComponent implements OnInit {
  items: NsItem[] = [];
  loaded = false;

  constructor(private loans: LoanService, private books: BookService, private reading: ReadingService, private toasts: ToastService) {}

  ngOnInit(): void {
    this.loans.myLoans().pipe(
      switchMap(list => {
        const active = list.filter(l => l.status !== 'RETURNED').slice(0, 4);
        if (active.length === 0) { return of<(NsItem | null)[]>([]); }
        return forkJoin(active.map(loan =>
          forkJoin({
            book: this.books.get(loan.bookId),
            prog: this.reading.progress(loan.bookId).pipe(catchError(() => of(null))),
          }).pipe(
            map(({ book, prog }): NsItem | null => {
              const saved = prog && prog.totalPages > 0 ? prog : null;
              const pages = (saved?.totalPages ?? book.pages ?? 0) > 0;
              const total = pages ? (saved?.totalPages ?? book.pages!) : 100;
              return { loan, book, pages, total, page: Math.min(Math.max(saved?.lastPage ?? 1, 1), total) };
            }),
            catchError(() => of(null)),
          ),
        ));
      }),
      catchError(() => of<(NsItem | null)[]>([])),
    ).subscribe(list => {
      this.items = list.filter((x): x is NsItem => x !== null);
      this.loaded = true;
    });
  }

  code(id: number): string { return cota(id); }

  pct(it: NsItem): number {
    return it.page <= 1 ? 0 : Math.round((100 * it.page) / it.total);
  }

  progText(it: NsItem): string {
    if (it.page <= 1) { return it.book.hasPdf ? 'Încă nedeschisă în cititor.' : 'Încă nu ai început-o.'; }
    return it.pages ? `Pagina ${it.page} din ${it.total} (${this.pct(it)}%)` : `${it.page}% parcurs`;
  }

  step(it: NsItem): number { return it.pages ? 25 : 10; }

  dueText(l: Loan): string {
    if (l.status === 'OVERDUE') { return `Întârziată de ${l.daysLate} ${l.daysLate === 1 ? 'zi' : 'zile'}. Returneaz-o cât mai curând.`; }
    const days = Math.ceil((new Date(l.dueDate).getTime() - Date.now()) / 86_400_000);
    const date = new Date(l.dueDate).toLocaleDateString('ro-RO');
    if (days <= 0) { return `Termenul de returnare e astăzi (${date}).`; }
    if (days === 1) { return `Termenul de returnare e mâine (${date}).`; }
    return `Mai ai ${days} zile, până pe ${date}.`;
  }

  /** Muta cursorul (doar afisare); se salveaza la eliberare, ca sa nu trimitem o cerere la fiecare pas. */
  onInput(it: NsItem, e: Event): void {
    it.page = Number((e.target as HTMLInputElement).value);
  }

  bump(it: NsItem): void {
    it.page = Math.min(it.total, it.page + this.step(it));
    this.save(it);
  }

  save(it: NsItem): void {
    this.reading.saveProgress(it.book.id, it.page, it.total).subscribe({ error: e => this.toasts.error(errorMessage(e)) });
  }
}
