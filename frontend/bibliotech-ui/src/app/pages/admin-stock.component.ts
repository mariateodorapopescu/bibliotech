import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { errorMessage } from '../core/api';
import { AuthService } from '../core/auth.service';
import { BookService } from '../core/book.service';
import { Book, BookStock, Library } from '../core/models';
import { LibraryService } from '../core/library.service';
import { ToastService } from '../core/toast.service';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-admin-stock',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h1 class="h3 mb-3"><i class="bi bi-boxes text-primary"></i> Stoc pe bibliotecă</h1>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }
    <div class="row g-2 mb-3 align-items-end">
      <div class="col-md-5">
        <label class="form-label small">Biblioteca</label>
        <select class="form-select" [(ngModel)]="libraryId" (ngModelChange)="load()" [disabled]="!auth.isAdmin">
          @for (l of libraries; track l.id) { <option [ngValue]="l.id">{{ l.name }} ({{ l.city }})</option> }
        </select>
      </div>
    </div>

    @if (libraryId) {
      <div class="card card-body mb-3">
        <h2 class="h6">Adaugă o carte în această bibliotecă</h2>
        <div class="row g-2">
          <div class="col-md-6">
            <input aria-label="Caută o carte după titlu…" class="form-control" placeholder="Caută o carte după titlu…" [ngModel]="query" (ngModelChange)="search($event)" />
            @if (found.length) {
              <div class="list-group mt-1">
                @for (b of found; track b.id) {
                  <button type="button" class="list-group-item list-group-item-action" (click)="pick(b)">{{ b.title }} <span class="text-muted small">— {{ b.authors.join(', ') }}</span></button>
                }
              </div>
            }
          </div>
          @if (picked) {
            <div class="col-md-4"><div class="form-control-plaintext">{{ picked.title }}</div></div>
            <div class="col-md-2 d-flex gap-1">
              <input class="form-control" type="number" min="1" [(ngModel)]="newTotal" />
              <button class="btn btn-gradient" (click)="addPicked()">Adaugă</button>
            </div>
          }
        </div>
      </div>

      <div class="table-responsive">
        <table class="table align-middle">
          <thead><tr><th>Carte</th><th>Disponibile</th><th style="width:160px">Total exemplare</th><th></th></tr></thead>
          <tbody>
            @for (s of rows; track s.bookId) {
              <tr>
                <td>{{ s.bookTitle }}</td>
                <td>{{ s.availableCopies }} / {{ s.totalCopies }}</td>
                <td><input class="form-control form-control-sm" type="number" min="0" [(ngModel)]="edits[s.bookId]" /></td>
                <td class="text-end"><button class="btn btn-sm btn-outline-primary" (click)="saveRow(s)">Salvează</button></td>
              </tr>
            } @empty { <tr><td colspan="4" class="text-muted">Nicio carte în această bibliotecă încă.</td></tr> }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class AdminStockComponent implements OnInit {
  libraries: Library[] = [];
  libraryId: number | null = null;
  rows: BookStock[] = [];
  edits: Record<number, number> = {};
  query = '';
  found: Book[] = [];
  picked: Book | null = null;
  newTotal = 1;
  error = '';

  constructor(public auth: AuthService, private libs: LibraryService, private books: BookService, private toasts: ToastService) {}

  ngOnInit(): void {
    this.libs.list().subscribe({
      next: ls => {
        this.libraries = ls;
        const own = this.auth.user?.libraryId ?? null;
        this.libraryId = this.auth.isAdmin ? (ls[0]?.id ?? null) : own;
        this.load();
      },
      error: e => (this.error = errorMessage(e)),
    });
  }

  load(): void {
    if (!this.libraryId) { return; }
    this.error = '';
    this.libs.stock(this.libraryId).subscribe({
      next: r => { this.rows = r; this.edits = Object.fromEntries(r.map(s => [s.bookId, s.totalCopies])); },
      error: e => (this.error = errorMessage(e)),
    });
  }

  search(q: string): void {
    this.query = q;
    if (q.trim().length < 2) { this.found = []; return; }
    this.books.search(q.trim(), null, 0, 6).subscribe({ next: p => (this.found = p.content), error: () => {} });
  }

  pick(b: Book): void { this.picked = b; this.found = []; this.query = b.title; }

  addPicked(): void {
    if (!this.libraryId || !this.picked) { return; }
    this.set(this.libraryId, this.picked.id, this.newTotal, () => { this.picked = null; this.query = ''; this.newTotal = 1; });
  }

  saveRow(s: BookStock): void {
    this.set(s.libraryId, s.bookId, this.edits[s.bookId], () => {});
  }

  private set(libraryId: number, bookId: number, total: number, done: () => void): void {
    this.error = '';
    this.libs.setStock(libraryId, bookId, total).subscribe({
      next: () => { this.toasts.success('Stoc actualizat.'); done(); this.load(); },
      error: e => (this.error = errorMessage(e)),
    });
  }
}
