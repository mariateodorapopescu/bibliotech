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
    <section class="hero" data-aos="fade-down">
      <i class="bi bi-tags hero-float"></i>
      <h1>Categorii</h1>
      <p class="mb-0">Alege o categorie și vezi toate cărțile din ea.</p>
    </section>

    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

    @if (loading) {
      <div class="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
        @for (i of [1,2,3,4,5,6]; track i) {
          <div class="col"><div class="card"><div class="skeleton" style="height:140px;border-radius:0"></div>
            <div class="card-body"><div class="skeleton mb-2" style="height:16px;width:60%"></div><div class="skeleton" style="height:12px"></div></div></div></div>
        }
      </div>
    } @else if (categories.length === 0) {
      <p class="text-muted">Nu există încă nicio categorie.</p>
    } @else {
      <div class="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
        @for (c of categories; track c.id; let i = $index) {
          <div class="col" data-aos="fade-up" [attr.data-aos-delay]="(i % 3) * 80">
            <a class="text-decoration-none text-reset d-block h-100" [routerLink]="['/categories', c.id]">
              <div class="card category-card h-100">
                <div class="category-banner-sm" [style.background]="bg(c)">
                  @if (!c.bannerImageId) { <i class="bi bi-bookmarks"></i> }
                </div>
                <div class="card-body">
                  <div class="d-flex justify-content-between align-items-start gap-2">
                    <h2 class="h5 mb-1">{{ c.name }}</h2>
                    <span class="badge rounded-pill text-bg-light border">{{ c.bookCount }} {{ c.bookCount === 1 ? 'carte' : 'cărți' }}</span>
                  </div>
                  <p class="text-muted small mb-0">{{ c.description || 'Răsfoiește cărțile din această categorie.' }}</p>
                </div>
              </div>
            </a>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .category-card { overflow: hidden; transition: transform .2s ease, box-shadow .2s ease; }
    .category-card:hover { transform: translateY(-4px); box-shadow: 0 14px 30px -14px rgba(0,0,0,.35); }
    .category-banner-sm { height: 140px; display: flex; align-items: center; justify-content: center;
      color: rgba(255,255,255,.85); font-size: 3.2rem; background-size: cover !important; background-position: center !important; }
  `],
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
}
