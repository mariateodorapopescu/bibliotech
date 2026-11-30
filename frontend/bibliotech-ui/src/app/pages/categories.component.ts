import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { errorMessage, fileUrl } from '../core/api';
import { BookService } from '../core/book.service';
import { categoryGradient } from '../core/category-style';
import { Category } from '../core/models';
import { RouterLink } from '@angular/router';

/** Pagina cu toate categoriile (/categories): fiecare card duce la pagina categoriei. */
@Component({
  selector: 'app-categories',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <section class="hero">
      <i class="bi bi-tags hero-float"></i>
      <h1>Categorii</h1>
      <p class="mb-0">Alege o categorie și vezi toate cărțile din ea.</p>
    </section>

    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

    @if (loading) {
      <div class="cat-grid" aria-busy="true" aria-label="Se încarcă categoriile">
        @for (i of [1,2,3,4,5,6]; track i) {
          <div class="cat-card cat-skeleton"><div class="skeleton" style="height:9.5rem;border-radius:0"></div>
            <div class="cat-body"><div class="skeleton" style="height:18px;width:55%"></div><div class="skeleton" style="height:12px"></div></div></div>
        }
      </div>
    } @else if (categories.length === 0) {
      <p class="text-muted">Nu există încă nicio categorie.</p>
    } @else {
      <div class="cat-grid">
        @for (c of categories; track c.id; let i = $index) {
          <a class="cat-card enter" [style.--i]="i" [routerLink]="['/categories', c.id]">
            <span class="cat-banner">
              <span class="cat-bg" [style.background]="bg(c)"></span>
              @if (!c.bannerImageId) { <i class="bi bi-bookmarks cat-icon" aria-hidden="true"></i> }
              <span class="cat-spines" aria-hidden="true">
                @for (h of spines(c.id); track $index) { <i [style.--h]="h + '%'" [style.--d]="$index"></i> }
              </span>
              <span class="cat-count">{{ c.bookCount }} {{ c.bookCount === 1 ? 'carte' : 'cărți' }}</span>
            </span>
            <span class="cat-body">
              <h2 class="h5 mb-0">{{ c.name }}</h2>
              <span class="cat-desc">{{ c.description || 'Răsfoiește cărțile din această categorie.' }}</span>
              <span class="cat-go">Vezi cărțile <i class="bi bi-arrow-right" aria-hidden="true"></i></span>
            </span>
          </a>
        }
      </div>
    }
  `,
})
export class CategoriesComponent implements OnInit {
  categories: Category[] = [];
  loading = true;
  error = '';

  constructor(private books: BookService) {}

  ngOnInit(): void {
    this.books.categories().subscribe({
      next: c => { this.categories = c; this.loading = false; },
      error: err => { this.error = errorMessage(err); this.loading = false; },
    });
  }

  bg(c: Category): string {
    const url = fileUrl(c.bannerImageId);
    return url ? `url(${url})` : categoryGradient(c.id);
  }

  /** Sapte cotoare decorative; inaltimile depind de id, deci fiecare categorie are "raftul" ei. */
  spines(id: number): number[] {
    return Array.from({ length: 7 }, (_, k) => 34 + ((Math.abs(id) * 7 + k * 13) % 9) * 6);
  }
}
