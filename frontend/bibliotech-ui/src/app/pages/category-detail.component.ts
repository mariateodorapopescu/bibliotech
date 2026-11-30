import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { errorMessage, fileUrl } from '../core/api';
import { BookService } from '../core/book.service';
import { categoryGradient } from '../core/category-style';
import { Book, BookFilters, Category, Page } from '../core/models';
import { activeFilters, noFilters } from '../core/book-filters';
import { BookFiltersComponent } from '../shared/book-filters.component';
import { BookViewsComponent } from '../shared/book-views.component';
import { ViewSwitchComponent } from '../shared/view-switch.component';
import { BookView, savedView } from '../shared/view-pref';
import { RouterLink } from '@angular/router';
import { PaginatorComponent } from '../shared/paginator.component';

/** Pagina unei categorii (/categories/:id): banner, titlu, meniul categoriilor si cartile din categorie. */
@Component({
  selector: 'app-category-detail',
  imports: [RouterLink, PaginatorComponent, BookFiltersComponent, BookViewsComponent, ViewSwitchComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

    @if (category) {
      <header class="category-banner mb-4" [style.background]="banner()" data-aos="fade-down">
        <div class="category-banner-text">
          <a routerLink="/categories" class="small text-white-50 text-decoration-none"><i class="bi bi-arrow-left"></i> Toate categoriile</a>
          <h1 class="mb-1">{{ category.name }}</h1>
          <p class="mb-0">{{ category.description || 'Cărțile din această categorie.' }}</p>
          <span class="badge rounded-pill text-bg-light mt-2">{{ category.bookCount }} {{ category.bookCount === 1 ? 'carte' : 'cărți' }}</span>
        </div>
      </header>
    }

    <div class="row g-4">
      <aside class="col-lg-3">
        <div class="card category-menu"><div class="list-group list-group-flush">
          <a class="list-group-item list-group-item-action fw-semibold" routerLink="/categories"><i class="bi bi-grid-3x3-gap me-2"></i>Toate categoriile</a>
          @for (c of categories; track c.id) {
            <a class="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
               [routerLink]="['/categories', c.id]" [class.active]="c.id === categoryId">
              <span>{{ c.name }}</span><span class="badge rounded-pill text-bg-light border">{{ c.bookCount }}</span>
            </a>
          }
        </div></div>
      </aside>

      <section class="col-lg-9">
        <div class="d-flex justify-content-end mb-2"><app-view-switch [view]="view" (viewChange)="view = $event" /></div>
        <app-book-filters [filters]="filters" [total]="result?.totalElements ?? null" idPrefix="cd" (filtersChange)="onFilters($event)" />
        @if (loading && !result) {
          <div class="shelf shelf-skeleton" aria-busy="true" aria-label="Se încarcă cărțile">
            @for (i of [1,2,3,4,5,6]; track i) {
              <div class="shelf-item">
                <div class="shelf-stand"><div class="shelf-book"><div class="skeleton skeleton-cover"></div></div></div>
                <div class="shelf-caption"><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line short"></div></div>
              </div>
            }
          </div>
        } @else if (result && result.content.length === 0) {
          <div class="text-center text-muted py-5">
            <i class="bi bi-emoji-frown" style="font-size:3rem" aria-hidden="true"></i>
            @if (activeFilters(filters) > 0) {
              <p class="mt-2">Nicio carte din această categorie nu se potrivește filtrelor.</p>
              <button type="button" class="btn btn-soft" (click)="onFilters(noFilters())">Șterge filtrele</button>
            } @else {
              <p class="mt-2">Nu există încă cărți în această categorie.</p>
            }
          </div>
        } @else {
          <app-book-views [books]="result?.content ?? []" [view]="view" [dim]="loading" />
        }
        <app-paginator [page]="result?.page ?? 0" [totalPages]="result?.totalPages ?? 0" (pageChange)="load($event)" />
      </section>
    </div>
  `,
  styles: [`
    .category-banner { position: relative; min-height: 220px; border-radius: 1.25rem; overflow: hidden; color: #fff;
      display: flex; align-items: flex-end; background-size: cover !important; background-position: center !important; }
    .category-banner::before { content: ''; position: absolute; inset: 0;
      background: linear-gradient(180deg, rgba(0,0,0,.05) 0%, rgba(0,0,0,.65) 100%); }
    .category-banner-text { position: relative; padding: 1.5rem 1.75rem; width: 100%; }
    .category-banner h1 { font-weight: 800; font-size: clamp(1.6rem, 4vw, 2.6rem); text-shadow: 0 2px 12px rgba(0,0,0,.4); }
    .category-banner p { opacity: .92; max-width: 40rem; text-shadow: 0 1px 8px rgba(0,0,0,.4); }
  `],
})
export class CategoryDetailComponent implements OnInit, OnDestroy {
  view: BookView = savedView();
  filters: BookFilters = noFilters();
  readonly activeFilters = activeFilters;
  readonly noFilters = noFilters;
  categoryId = 0;
  category: Category | null = null;
  categories: Category[] = [];
  result: Page<Book> | null = null;
  loading = false;
  error = '';
  private sub?: Subscription;

  constructor(private route: ActivatedRoute, private books: BookService) {}

  ngOnInit(): void {
    this.books.categories().subscribe({ next: c => (this.categories = c) });
    // la schimbarea categoriei din meniu se reincarca pagina, fara sa se reinstantieze componenta
    this.sub = this.route.paramMap.subscribe(p => {
      this.categoryId = Number(p.get('id'));
      this.category = null;
      this.result = null;
      this.filters = noFilters();
      this.error = '';
      this.books.category(this.categoryId).subscribe({
        next: c => (this.category = c),
        error: err => (this.error = errorMessage(err)),
      });
      this.load(0);
    });
  }

  ngOnDestroy(): void { this.sub?.unsubscribe(); }

  load(page: number): void {
    const id = this.categoryId;
    this.loading = true;
    this.books.search('', id, page, 12, this.filters).subscribe({
      next: r => { if (id === this.categoryId) { this.result = r; this.loading = false; } },
      error: err => { this.error = errorMessage(err); this.loading = false; },
    });
  }

  banner(): string {
    const url = fileUrl(this.category?.bannerImageId);
    return url ? `url(${url})` : categoryGradient(this.categoryId);
  }

  onFilters(f: BookFilters): void {
    this.filters = f;
    this.load(0);
  }
}
