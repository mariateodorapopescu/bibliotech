import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, takeUntil, tap } from 'rxjs';
import { errorMessage } from '../core/api';
import { BookService } from '../core/book.service';
import { activeFilters, noFilters } from '../core/book-filters';
import { Book, BookFilters, Category, Page } from '../core/models';
import { FormsModule } from '@angular/forms';
import { PaginatorComponent } from '../shared/paginator.component';
import { BookFiltersComponent } from '../shared/book-filters.component';
import { BookViewsComponent } from '../shared/book-views.component';
import { TickerComponent } from '../shared/ticker.component';
import { ViewSwitchComponent } from '../shared/view-switch.component';
import { BookView, savedView } from '../shared/view-pref';

@Component({
  selector: 'app-book-list',
  imports: [TickerComponent, ViewSwitchComponent, BookFiltersComponent, BookViewsComponent, FormsModule, PaginatorComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <app-ticker [items]="tickerItems()" />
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

    <div class="catalog-bar">
    <div class="tabs" role="group" aria-label="Filtrează după categorie">
      <button type="button" class="chip" [class.active]="categoryId === null" [attr.aria-pressed]="categoryId === null" (click)="pick(null)">Toate</button>
      @for (c of categories; track c.id) {
        <button type="button" class="chip" [class.active]="categoryId === c.id" [attr.aria-pressed]="categoryId === c.id" (click)="pick(c.id)">{{ c.name }}</button>
      }
    </div>
      <app-view-switch [view]="view" (viewChange)="view = $event" />
    </div>

    <app-book-filters [filters]="filters" [total]="result?.totalElements ?? null" idPrefix="cat" (filtersChange)="onFilters($event)" />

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
        @if (query || categoryId !== null || activeFilters(filters) > 0) {
          <button type="button" class="btn btn-soft" (click)="reset()">Șterge filtrele</button>
        }
      </div>
    } @else {
      <app-book-views [books]="result?.content ?? []" [view]="view" [dim]="loading" />
    }
    <app-paginator [page]="result?.page ?? 0" [totalPages]="result?.totalPages ?? 0" (pageChange)="load($event)" />
  `,
})
export class BookListComponent implements OnInit, OnDestroy {
  query = '';
  view: BookView = savedView();
  filters: BookFilters = noFilters();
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
      switchMap(page => this.books.search(this.query.trim(), this.categoryId, page, 12, this.filters).pipe(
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
    this.filters = noFilters();
    this.load(0);
  }

  /** Enter in campul de cautare: cauta imediat, fara asteptare. */
  search(): void {
    this.load(0);
  }

  load(page: number): void {
    this.load$.next(page);
  }

  onFilters(f: BookFilters): void {
    this.filters = f;
    this.load(0);
  }

  activeFilters = activeFilters;

  /** Textele din bara care deruleaza: cifre reale din catalog si un citat scurt. */
  tickerItems(): string[] {
    const total = this.categories.reduce((n, c) => n + c.bookCount, 0);
    const items: string[] = [];
    if (total > 0) { items.push(total + ' titluri în catalog'); }
    for (const c of this.categories.slice(0, 8)) { items.push(c.name + ': ' + c.bookCount + (c.bookCount === 1 ? ' carte' : ' cărți')); }
    items.push('Fiecare carte returnată pune o ștampilă pe filele caietului tău de lectură');
    items.push('„O bibliotecă nu este un lux, ci o necesitate a vieții.” — Henry Ward Beecher');
    return items;
  }
}
