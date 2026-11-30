import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, debounceTime } from 'rxjs';
import { activeFilters } from '../core/book-filters';
import { BookFilters } from '../core/models';

/**
 * Butonul „Filtre” si panoul cu: doar disponibile, doar cu PDF, an de la / pana la, sortare. Nu aplica nimic singur:
 * emite filtrele noi, iar pagina le aplica pe server (catalog, categorie) sau in browser (recomandate).
 * Anii se trimit dupa 450 ms de la ultima cifra tastata.
 */
@Component({
  selector: 'app-book-filters',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="filters-bar">
      <button type="button" class="chip" [class.active]="open || count() > 0" [attr.aria-expanded]="open" [attr.aria-controls]="idPrefix + '-panel'" (click)="open = !open">
        <i class="bi bi-sliders" aria-hidden="true"></i> Filtre@if (count() > 0) { <span class="filters-count">{{ count() }}</span> }
      </button>
      @if (total !== null) { <span class="small text-muted" role="status" aria-live="polite">{{ total }} {{ total === 1 ? 'titlu' : 'titluri' }}</span> }
    </div>
    @if (open) {
      <form [id]="idPrefix + '-panel'" class="filters-panel" (submit)="$event.preventDefault()" aria-label="Filtre pentru cărți">
        <div class="form-check form-switch">
          <input class="form-check-input" type="checkbox" role="switch" [id]="idPrefix + '-avail'" name="available" [ngModel]="filters.available" (ngModelChange)="set('available', $event)" />
          <label class="form-check-label" [for]="idPrefix + '-avail'">Doar cărți disponibile acum</label>
        </div>
        <div class="form-check form-switch">
          <input class="form-check-input" type="checkbox" role="switch" [id]="idPrefix + '-pdf'" name="pdf" [ngModel]="filters.pdf" (ngModelChange)="set('pdf', $event)" />
          <label class="form-check-label" [for]="idPrefix + '-pdf'">Doar cu PDF (le poți citi online)</label>
        </div>
        <div>
          <label class="form-label" [for]="idPrefix + '-from'">An de la</label>
          <input class="form-control" [id]="idPrefix + '-from'" name="yearFrom" type="number" min="1000" max="2100" inputmode="numeric" [ngModel]="filters.yearFrom" (ngModelChange)="year('yearFrom', $event)" />
        </div>
        <div>
          <label class="form-label" [for]="idPrefix + '-to'">An până la</label>
          <input class="form-control" [id]="idPrefix + '-to'" name="yearTo" type="number" min="1000" max="2100" inputmode="numeric" [ngModel]="filters.yearTo" (ngModelChange)="year('yearTo', $event)" />
        </div>
        <div>
          <label class="form-label" [for]="idPrefix + '-sort'">Sortează după</label>
          <select class="form-select" [id]="idPrefix + '-sort'" name="sort" [ngModel]="filters.sort" (ngModelChange)="set('sort', $event)">
            <option value="title">Titlu, A–Z</option>
            <option value="title_desc">Titlu, Z–A</option>
            <option value="newest">Cele mai noi</option>
            <option value="oldest">Cele mai vechi</option>
            <option value="available">Cele mai disponibile</option>
          </select>
        </div>
        <div class="filters-actions">
          <button type="button" class="btn btn-soft" (click)="clear()" [disabled]="count() === 0">Șterge filtrele</button>
        </div>
      </form>
    }
  `,
})
export class BookFiltersComponent implements OnInit, OnDestroy {
  @Input({ required: true }) filters!: BookFilters;
  /** Numarul de rezultate, afisat langa buton; null = nu se afiseaza. */
  @Input() total: number | null = null;
  /** Prefix pentru id-uri, ca doua panouri pe aceeasi pagina sa nu se ciocneasca. */
  @Input() idPrefix = 'flt';
  @Output() filtersChange = new EventEmitter<BookFilters>();

  open = false;
  private years$ = new Subject<BookFilters>();
  private sub?: Subscription;

  ngOnInit(): void {
    this.sub = this.years$.pipe(debounceTime(450)).subscribe(f => this.filtersChange.emit(f));
  }

  ngOnDestroy(): void { this.sub?.unsubscribe(); }

  count(): number { return activeFilters(this.filters); }

  set<K extends keyof BookFilters>(key: K, value: BookFilters[K]): void {
    this.filters = Object.assign({}, this.filters, { [key]: value }) as BookFilters;
    this.filtersChange.emit(this.filters);
  }

  year(key: 'yearFrom' | 'yearTo', value: number | string | null): void {
    const n = value === null || value === '' ? null : Number(value);
    this.filters = Object.assign({}, this.filters, { [key]: n !== null && Number.isFinite(n) ? Math.trunc(n) : null }) as BookFilters;
    this.years$.next(this.filters);
  }

  clear(): void {
    this.filters = { available: false, pdf: false, yearFrom: null, yearTo: null, sort: 'title' };
    this.filtersChange.emit(this.filters);
  }
}
