import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, takeUntil, tap } from 'rxjs';
import { errorMessage, fileUrl } from '../core/api';
import { BookService } from '../core/book.service';
import { Book, Category, Page } from '../core/models';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PaginatorComponent } from '../shared/paginator.component';

@Component({
  selector: 'app-book-list',
  imports: [FormsModule, RouterLink, PaginatorComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <section class="hero">
      <i class="bi bi-book hero-float" aria-hidden="true"></i>
      <h1>Găsește următoarea ta carte preferată</h1>
      <p class="mb-4">Caută în catalogul bibliotecii după titlu sau autor, apoi cere împrumutul la bibliotecă.</p>
      <form class="search-box" role="search" (ngSubmit)="search()">
        <i class="bi bi-search" aria-hidden="true"></i>
        <input class="form-control form-control-lg rounded-pill" type="search" name="query" aria-label="Caută o carte după titlu sau autor" [ngModel]="query" (ngModelChange)="onType($event)"
               placeholder="Caută după titlu sau autor…" autocomplete="off" spellcheck="false" />
        <button type="submit" class="search-btn">Caută</button>
      </form>
    </section>

    <div class="tabs" role="group" aria-label="Filtrează după categorie">
      <button type="button" class="chip" [class.active]="categoryId === null" [attr.aria-pressed]="categoryId === null" (click)="pick(null)">Toate</button>
      @for (c of categories; track c.id) {
        <button type="button" class="chip" [class.active]="categoryId === c.id" [attr.aria-pressed]="categoryId === c.id" (click)="pick(c.id)">{{ c.name }}</button>
      }
    </div>

    @if (error) {
      <div class="alert alert-danger" role="alert">{{ error }}</div>
    }

    @if (loading && !result) {
      <div class="shelf shelf-skeleton" aria-busy="true" aria-label="Se încarcă cărțile">
        @for (i of [1,2,3,4,5,6,7,8]; track i) {
          <div class="shelf-item">
            <div class="shelf-stand"><div class="shelf-book"><div class="skeleton skeleton-cover"></div></div></div>
            <div class="shelf-caption"><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line short"></div></div>
          </div>
        }
      </div>
    } @else if (result && result.content.length === 0) {
      <div class="empty-state">
        <i class="bi bi-journal-x" aria-hidden="true"></i>
        <p>Nicio carte nu se potrivește cu căutarea. Încearcă alt titlu sau alt autor.</p>
        @if (query || categoryId !== null) {
          <button type="button" class="btn btn-soft" (click)="reset()">Șterge filtrele</button>
        }
      </div>
    } @else {
      <div class="shelf" [style.opacity]="loading ? 0.5 : 1" style="transition: opacity .15s">
        @for (b of result?.content ?? []; track b.id) {
          <a class="shelf-item" [routerLink]="['/books', b.id]">
            <div class="shelf-stand">
              <div class="shelf-book">
                @if (thumb(b)) {
                  <img [src]="thumb(b)" class="shelf-cover" [alt]="'Coperta cărții ' + b.title" loading="lazy" />
                } @else {
                  <span class="shelf-cover shelf-cover-empty">{{ b.title }}</span>
                }
              </div>
            </div>
            <div class="shelf-caption">
              <p class="shelf-title">{{ b.title }}</p>
              <p class="shelf-author">{{ b.authors.join(', ') }}</p>
              <span class="shelf-avail"><span class="avail-dot" [class.none]="b.availableCopies === 0"></span>{{ b.availableCopies > 0 ? b.availableCopies + ' disponibile' : 'Indisponibilă' }}</span>
            </div>
          </a>
        }
      </div>
    }
    <app-paginator [page]="result?.page ?? 0" [totalPages]="result?.totalPages ?? 0" (pageChange)="load($event)" />
  `,
})
export class BookListComponent implements OnInit, OnDestroy {
  query = '';
  categoryId: number | null = null;
  categories: Category[] = [];
  result: Page<Book> | null = null;
  loading = false;
  error = '';

  private typed$ = new Subject<string>();
  private load$ = new Subject<number>();
  private destroy$ = new Subject<void>();

  constructor(private books: BookService) {}

  ngOnInit(): void {
    this.books.categories().subscribe({ next: c => (this.categories = c) });

    // Fiecare cerere noua o anuleaza pe cea veche (switchMap), ca rezultatele vechi sa nu le acopere pe cele noi.
    this.load$.pipe(
      tap(() => { this.loading = true; this.error = ''; }),
      switchMap(page => this.books.search(this.query.trim(), this.categoryId, page).pipe(
        catchError(err => { this.error = errorMessage(err); return of(null); }),
      )),
      takeUntil(this.destroy$),
    ).subscribe(r => {
      if (r) { this.result = r; }
      this.loading = false;
    });

    // Cautare "pe masura ce tastezi": asteapta 300 ms dupa ultima tasta si ignora textul neschimbat.
    this.typed$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$),
    ).subscribe(() => this.load$.next(0));

    this.load$.next(0);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onType(text: string): void {
    this.query = text;
    this.typed$.next(text.trim());
  }

  pick(id: number | null): void {
    this.categoryId = id;
    this.load(0);
  }

  reset(): void {
    this.query = '';
    this.categoryId = null;
    this.load(0);
  }

  /** Enter in campul de cautare: cauta imediat, fara asteptare. */
  search(): void {
    this.load(0);
  }

  load(page: number): void {
    this.load$.next(page);
  }

  thumb(b: Book): string | null {
    return fileUrl(b.thumbnailId);
  }
}
