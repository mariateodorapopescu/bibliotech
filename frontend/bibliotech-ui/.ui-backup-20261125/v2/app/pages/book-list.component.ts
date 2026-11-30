import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, takeUntil, tap } from 'rxjs';
import { errorMessage, fileUrl } from '../core/api';
import { BookService } from '../core/book.service';
import { Book, Category, Page } from '../core/models';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PaginatorComponent } from '../shared/paginator.component';
import { TiltDirective } from '../shared/tilt.directive';

@Component({
  selector: 'app-book-list',
  imports: [FormsModule, RouterLink, PaginatorComponent, TiltDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <section class="hero" data-aos="fade-down">
      <i class="bi bi-book hero-float"></i>
      <h1>Găsește următoarea ta carte preferată</h1>
      <p class="mb-4">Caută în catalogul bibliotecii după titlu sau autor, apoi cere împrumutul la bibliotecă.</p>
      <form class="search-box" (ngSubmit)="search()">
        <i class="bi bi-search" aria-hidden="true"></i>
        <input class="form-control form-control-lg rounded-pill" type="search" name="query" aria-label="Caută o carte după titlu sau autor" [ngModel]="query" (ngModelChange)="onType($event)"
               placeholder="Caută după titlu sau autor…" autocomplete="off" />
        <button type="submit" class="search-btn"><i class="bi bi-search me-1" aria-hidden="true"></i>Caută</button>
      </form>
    </section>

    <div class="d-flex flex-wrap gap-2 mb-4" role="group" aria-label="Filtrează după categorie" data-aos="fade-up">
      <button type="button" class="chip" [class.active]="categoryId === null" [attr.aria-pressed]="categoryId === null" (click)="pick(null)">Toate</button>
      @for (c of categories; track c.id) {
        <button type="button" class="chip" [class.active]="categoryId === c.id" [attr.aria-pressed]="categoryId === c.id" (click)="pick(c.id)">{{ c.name }}</button>
      }
    </div>

    @if (error) {
      <div class="alert alert-danger" role="alert">{{ error }}</div>
    }

    @if (loading && !result) {
      <div class="row row-cols-2 row-cols-md-3 row-cols-lg-4 g-4" aria-busy="true" aria-label="Se încarcă cărțile">
        @for (i of [1,2,3,4,5,6,7,8]; track i) {
          <div class="col">
            <div class="card"><div class="skeleton skeleton-cover"></div>
              <div class="card-body"><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line short"></div></div>
            </div>
          </div>
        }
      </div>
    } @else if (result && result.content.length === 0) {
      <div class="empty-state">
        <i class="bi bi-journal-x" aria-hidden="true"></i>
        <p>Nu am găsit nicio carte pentru căutarea ta.</p>
        @if (query || categoryId !== null) {
          <button type="button" class="btn btn-soft" (click)="reset()">Șterge filtrele</button>
        }
      </div>
    } @else {
      <div class="row row-cols-2 row-cols-md-3 row-cols-lg-4 g-4" [style.opacity]="loading ? 0.5 : 1" style="transition: opacity .15s">
        @for (b of result?.content ?? []; track b.id; let i = $index) {
          <div class="col" data-aos="fade-up" [attr.data-aos-delay]="(i % 4) * 80">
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
