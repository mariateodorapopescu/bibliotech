import { FormGuardDirective } from '../shared/form-guard.directive';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, takeUntil } from 'rxjs';
import { errorMessage, fileUrl } from '../core/api';
import { AdminService } from '../core/admin.service';
import { BookService } from '../core/book.service';
import { Book, BookRequest, Category, Page } from '../core/models';
import { FormsModule } from '@angular/forms';
import { PaginatorComponent } from '../shared/paginator.component';

@Component({
  selector: 'app-admin-books',
  imports: [FormGuardDirective, FormsModule, PaginatorComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h2 class="h4 mb-0">Cărți</h2>
      <button class="btn btn-primary" (click)="newBook()">Adaugă carte</button>
    </div>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }
    @if (info) { <div class="alert alert-success" role="status">{{ info }}</div> }

    @if (editing) {
      <div class="card shadow-sm mb-4"><div class="card-body">
        <h3 class="h6">{{ editingId ? 'Editează cartea' : 'Carte nouă' }}</h3>
        <form btFormGuard (ngSubmit)="save()" #f="ngForm">
          <div class="row g-2">
            <div class="col-md-8"><label class="form-label small">Titlu</label>
              <input class="form-control" name="title" [(ngModel)]="form.title" required maxlength="200" /></div>
            <div class="col-md-4"><label class="form-label small">ISBN</label>
              <input class="form-control" name="isbn" [(ngModel)]="isbn" maxlength="17" /></div>
            <div class="col-md-6"><label class="form-label small">Autori (separați prin virgulă)</label>
              <input class="form-control" name="authors" [(ngModel)]="authorsText" required /></div>
            <div class="col-md-3"><label class="form-label small">Editura</label>
              <input class="form-control" name="publisher" [(ngModel)]="publisher" /></div>
            <div class="col-md-3"><label class="form-label small">Categoria</label>
              <select class="form-select" name="category" [(ngModel)]="form.categoryId" required>
                <option [ngValue]="null" disabled>Alege…</option>
                @for (c of categories; track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
              </select></div>
            <div class="col-md-3"><label class="form-label small">Colecția</label>
              <input class="form-control" name="collection" [(ngModel)]="collection" /></div>
            <div class="col-md-3"><label class="form-label small">Ediția</label>
              <input class="form-control" name="edition" [(ngModel)]="edition" /></div>
            <div class="col-md-3"><label class="form-label small">Traducător</label>
              <input class="form-control" name="translator" [(ngModel)]="translator" /></div>
            <div class="col-md-3"><label class="form-label small" for="f-a-books-format">Format</label>
              <input id="f-a-books-format" class="form-control" name="format" [(ngModel)]="format" placeholder="de ex. 13x20 cm" /></div>
            <div class="col-md-2"><label class="form-label small">Pagini</label>
              <input class="form-control" type="number" min="1" name="pages" [(ngModel)]="form.pages" /></div>
            <div class="col-md-2"><label class="form-label small">An apariție</label>
              <input class="form-control" type="number" min="1400" max="2100" name="year" [(ngModel)]="form.publicationYear" /></div>
            <div class="col-md-3"><label class="form-label small">Copertă</label>
              <select class="form-select" name="coverType" [(ngModel)]="form.coverType">
                <option value="PAPERBACK">Broșată</option>
                <option value="HARDCOVER">Cartonată</option>
              </select></div>
            <div class="col-12"><label class="form-label small">Descriere</label>
              <textarea class="form-control" rows="3" name="description" [(ngModel)]="description"></textarea></div>
          </div>
          <div class="mt-3 d-flex gap-2">
            <button class="btn btn-primary" type="submit">Salvează</button>
            <button class="btn btn-outline-secondary" type="button" (click)="editing = false">Anulează</button>
          </div>
        </form>

        @if (editingId) {
          <hr />
          <div class="row g-4">
            <div class="col-md-6">
              <h4 class="h6">Coperta</h4>
              <div class="d-flex gap-3 align-items-start">
                @if (current?.coverImageId) {
                  <img [src]="fileUrl(current?.coverImageId)" alt="Coperta" class="rounded border"
                       style="width:110px;height:auto;object-fit:cover" />
                } @else {
                  <div class="rounded border bg-light d-flex align-items-center justify-content-center text-muted small"
                       style="width:110px;height:150px">Fără copertă</div>
                }
                <div class="flex-grow-1">
                  <label class="btn btn-sm btn-outline-primary mb-2">
                    <i class="bi bi-upload"></i> {{ current?.coverImageId ? 'Încarcă altă copertă' : 'Încarcă copertă' }}
                    <input type="file" accept=".jpg,.jpeg,.png" hidden (change)="uploadCover($event)" />
                  </label>
                  @if (current?.coverImageId) {
                    <div><button type="button" class="btn btn-sm btn-outline-danger" (click)="removeCover()">
                      <i class="bi bi-trash"></i> Șterge coperta</button></div>
                  }
                  <div class="form-text">JPG sau PNG, maximum 10 MB. Se face și miniatura.</div>
                </div>
              </div>
            </div>
            <div class="col-md-6">
              <h4 class="h6">PDF-ul cărții</h4>
              @if (current?.hasPdf) {
                <p class="small mb-2"><i class="bi bi-file-earmark-pdf text-danger"></i> PDF încărcat.
                  <a [href]="pdfUrl(editingId)" target="_blank" rel="noopener">Deschide</a></p>
              } @else {
                <p class="small text-muted mb-2">Nu există PDF pentru această carte.</p>
              }
              <label class="btn btn-sm btn-outline-primary me-1 mb-2">
                <i class="bi bi-upload"></i> {{ current?.hasPdf ? 'Încarcă alt PDF' : 'Încarcă PDF' }}
                <input type="file" accept=".pdf" hidden (change)="uploadPdf($event)" />
              </label>
              @if (current?.hasPdf) {
                <button type="button" class="btn btn-sm btn-outline-danger mb-2" (click)="removePdf()">
                  <i class="bi bi-trash"></i> Șterge PDF-ul</button>
              }
              <div class="form-text">Maximum 30 MB.</div>
            </div>
          </div>
        } @else {
          <p class="text-muted small mt-3 mb-0">După salvare poți încărca coperta și PDF-ul.</p>
        }
      </div></div>
    }

    <form class="row g-2 mb-3" (ngSubmit)="load(0)">
      <div class="col-md-8"><input aria-label="Caută după titlu sau autor…" class="form-control" name="q" [ngModel]="query" (ngModelChange)="onType($event)" placeholder="Caută după titlu sau autor…" autocomplete="off" /></div>
      <div class="col-md-2 d-grid"><button class="btn btn-outline-primary" type="submit">Caută</button></div>
    </form>

    <div class="table-responsive">
      <table class="table align-middle">
        <thead><tr><th>Titlu</th><th>Autori</th><th>Categorie</th><th>Exemplare</th><th>PDF</th><th></th></tr></thead>
        <tbody>
          @for (b of result?.content ?? []; track b.id) {
            <tr>
              <td>{{ b.title }}</td>
              <td class="text-muted">{{ b.authors.join(', ') }}</td>
              <td>{{ b.categoryName }}</td>
              <td>{{ b.availableCopies }} / {{ b.totalCopies }}</td>
              <td>{{ b.hasPdf ? 'Da' : '—' }}</td>
              <td class="text-end text-nowrap">
                <button class="btn btn-sm btn-outline-primary me-1" (click)="edit(b)">Editează</button>
                <button class="btn btn-sm btn-outline-danger" (click)="remove(b)">Șterge</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <app-paginator [page]="result?.page ?? 0" [totalPages]="result?.totalPages ?? 0" (pageChange)="load($event)" />
  `,
})
export class AdminBooksComponent implements OnInit, OnDestroy {
  result: Page<Book> | null = null;
  categories: Category[] = [];
  query = '';
  private typed$ = new Subject<string>();
  private destroy$ = new Subject<void>();
  editing = false;
  editingId: number | null = null;
  current: Book | null = null; // starea curenta a cartii editate (coperta/PDF)
  fileUrl = fileUrl;
  error = '';
  info = '';

  form: BookRequest = this.empty();
  // campuri text, ca sa putem transforma "" in null la trimitere
  isbn = ''; publisher = ''; collection = ''; edition = ''; translator = ''; format = ''; description = '';
  authorsText = '';

  constructor(private admin: AdminService, private books: BookService) {}

  pdfUrl(id: number | null): string { return id ? this.books.pdfUrl(id) : ''; }

  ngOnInit(): void {
    this.admin.categories().subscribe({ next: c => (this.categories = c) });

    // cautare pe masura ce tastezi (300 ms dupa ultima tasta; cererile vechi se anuleaza)
    this.typed$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(() => this.admin.books(this.query.trim(), 0).pipe(
        catchError(err => { this.error = errorMessage(err); return of(null); }),
      )),
      takeUntil(this.destroy$),
    ).subscribe(r => { if (r) { this.result = r; this.error = ''; } });

    this.load(0);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onType(text: string): void {
    this.query = text;
    this.typed$.next(text.trim());
  }

  private empty(): BookRequest {
    return {
      title: '', isbn: null, authorNames: [], publisherName: null, categoryId: null, collectionName: null,
      edition: null, translator: null, pages: null, format: null, coverType: 'PAPERBACK',
      publicationYear: null, description: null,
    };
  }

  load(page: number): void {
    this.admin.books(this.query, page).subscribe({
      next: r => (this.result = r),
      error: err => (this.error = errorMessage(err)),
    });
  }

  newBook(): void {
    this.reset();
    this.form = this.empty();
    this.isbn = this.publisher = this.collection = this.edition = this.translator = this.format = this.description = '';
    this.authorsText = '';
    this.editingId = null;
    this.current = null;
    this.editing = true;
  }

  edit(b: Book): void {
    this.reset();
    this.editingId = b.id;
    this.current = b;
    this.form = {
      title: b.title, isbn: b.isbn, authorNames: b.authors, publisherName: b.publisher, categoryId: b.categoryId,
      collectionName: b.collectionName, edition: b.edition, translator: b.translator, pages: b.pages,
      format: b.format, coverType: b.coverType, publicationYear: b.publicationYear, description: b.description,
    };
    this.isbn = b.isbn ?? ''; this.publisher = b.publisher ?? ''; this.collection = b.collectionName ?? '';
    this.edition = b.edition ?? ''; this.translator = b.translator ?? ''; this.format = b.format ?? '';
    this.description = b.description ?? '';
    this.authorsText = b.authors.join(', ');
    this.editing = true;
  }

  private reset(): void { this.error = ''; this.info = ''; }

  private nn(s: string): string | null { return s.trim() === '' ? null : s.trim(); }

  save(): void {
    this.reset();
    const body: BookRequest = {
      ...this.form,
      isbn: this.nn(this.isbn),
      publisherName: this.nn(this.publisher),
      collectionName: this.nn(this.collection),
      edition: this.nn(this.edition),
      translator: this.nn(this.translator),
      format: this.nn(this.format),
      description: this.nn(this.description),
      pages: this.form.pages || null,
      publicationYear: this.form.publicationYear || null,
      authorNames: this.authorsText.split(',').map(a => a.trim()).filter(a => a.length > 0),
    };
    const call = this.editingId ? this.admin.updateBook(this.editingId, body) : this.admin.createBook(body);
    call.subscribe({
      next: saved => {
        this.info = 'Cartea a fost salvată.';
        this.editingId = saved.id; // acum se pot incarca coperta si PDF-ul
        this.current = saved;
        this.load(this.result?.page ?? 0);
      },
      error: err => (this.error = errorMessage(err)),
    });
  }

  uploadCover(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.editingId) { return; }
    this.reset();
    this.admin.uploadCover(this.editingId, file).subscribe({
      next: b => { this.current = b; this.info = 'Coperta a fost încărcată.'; this.load(this.result?.page ?? 0); input.value = ''; },
      error: err => { this.error = errorMessage(err); input.value = ''; },
    });
  }

  uploadPdf(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.editingId) { return; }
    this.reset();
    this.admin.uploadPdf(this.editingId, file).subscribe({
      next: b => { this.current = b; this.info = 'PDF-ul a fost încărcat.'; this.load(this.result?.page ?? 0); input.value = ''; },
      error: err => { this.error = errorMessage(err); input.value = ''; },
    });
  }

  removeCover(): void {
    if (!this.editingId || !confirm('Ștergi coperta acestei cărți?')) { return; }
    this.reset();
    this.admin.deleteCover(this.editingId).subscribe({
      next: b => { this.current = b; this.info = 'Coperta a fost ștearsă.'; this.load(this.result?.page ?? 0); },
      error: err => (this.error = errorMessage(err)),
    });
  }

  removePdf(): void {
    if (!this.editingId || !confirm('Ștergi PDF-ul acestei cărți?')) { return; }
    this.reset();
    this.admin.deletePdf(this.editingId).subscribe({
      next: b => { this.current = b; this.info = 'PDF-ul a fost șters.'; this.load(this.result?.page ?? 0); },
      error: err => (this.error = errorMessage(err)),
    });
  }

  remove(b: Book): void {
    if (!confirm(`Ștergi cartea „${b.title}"?`)) { return; }
    this.reset();
    this.admin.deleteBook(b.id).subscribe({
      next: () => this.load(0),
      error: err => (this.error = errorMessage(err)),
    });
  }
}
