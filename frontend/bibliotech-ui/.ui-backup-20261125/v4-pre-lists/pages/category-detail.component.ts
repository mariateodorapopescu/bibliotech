import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { errorMessage, fileUrl } from '../core/api';
import { BookService } from '../core/book.service';
import { categoryGradient } from '../core/category-style';
import { Book, Category, Page } from '../core/models';
import { RouterLink } from '@angular/router';
import { PaginatorComponent } from '../shared/paginator.component';
import { TiltDirective } from '../shared/tilt.directive';

/** Pagina unei categorii (/categories/:id): banner, titlu, meniul categoriilor si cartile din categorie. */
@Component({
  selector: 'app-category-detail',
  imports: [RouterLink, PaginatorComponent, TiltDirective],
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
        @if (loading && !result) {
          <div class="row row-cols-2 row-cols-md-3 g-4">
            @for (i of [1,2,3,4,5,6]; track i) {
              <div class="col"><div class="card"><div class="skeleton" style="aspect-ratio:2/3;border-radius:0"></div>
                <div class="card-body"><div class="skeleton mb-2" style="height:14px"></div><div class="skeleton" style="height:12px;width:60%"></div></div></div></div>
            }
          </div>
        } @else if (result && result.content.length === 0) {
          <div class="text-center text-muted py-5">
            <i class="bi bi-emoji-frown" style="font-size:3rem"></i>
            <p class="mt-2">Nu există încă cărți în această categorie.</p>
          </div>
        } @else {
          <div class="row row-cols-2 row-cols-md-3 g-4" [style.opacity]="loading ? 0.5 : 1" style="transition: opacity .15s">
            @for (b of result?.content ?? []; track b.id; let i = $index) {
              <div class="col" data-aos="fade-up" [attr.data-aos-delay]="(i % 3) * 80">
                <a class="text-decoration-none text-reset d-block h-100" [routerLink]="['/books', b.id]">
                  <div class="card book-card" appTilt>
                    <div class="cover-wrap">
                      @if (thumb(b)) {
                        <img [src]="thumb(b)" class="book-cover" [alt]="b.title" loading="lazy" />
                      } @else {
                        <div class="book-cover book-cover-empty d-flex align-items-center justify-content-center"><i class="bi bi-journal-bookmark"></i><span>Fără copertă</span></div>
                      }
                    </div>
                    <div class="card-body p-3">
                      <div class="fw-semibold lh-sm mb-1">{{ b.title }}</div>
                      <div class="text-muted small mb-2">{{ b.authors.join(', ') }}</div>
                      <div class="small">
                        <span class="avail-dot" [class.none]="b.availableCopies === 0"></span>
                        {{ b.availableCopies > 0 ? b.availableCopies + ' disponibile' : 'Indisponibilă' }}
                      </div>
                    </div>
                  </div>
                </a>
              </div>
            }
          </div>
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
    this.books.search('', id, page, 12).subscribe({
      next: r => { if (id === this.categoryId) { this.result = r; this.loading = false; } },
      error: err => { this.error = errorMessage(err); this.loading = false; },
    });
  }

  banner(): string {
    const url = fileUrl(this.category?.bannerImageId);
    return url ? `url(${url})` : categoryGradient(this.categoryId);
  }

  thumb(b: Book): string | null { return fileUrl(b.thumbnailId); }
}
