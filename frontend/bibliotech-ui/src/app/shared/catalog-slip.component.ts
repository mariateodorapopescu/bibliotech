import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { Book } from '../core/models';
import { cota } from './book3d.component';

/** Hash stabil: aceeasi carte are mereu acelasi cod de bare. */
function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Fisa de catalog: tichet pe hartie liniata, cu perforatie, cod de bare si stampila de disponibilitate. */
@Component({
  selector: 'app-catalog-slip',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <article class="slip" [attr.aria-label]="'Fișa de catalog a cărții ' + book.title">
      <header class="slip-head"><span>Fișă de catalog</span><b>{{ code }}</b></header>
      <h3 class="slip-title">{{ book.title }}</h3>
      <p class="slip-author">{{ book.authors.join(', ') }}</p>
      <dl class="slip-rows">
        <div><dt>Categorie</dt><dd>{{ book.categoryName }}</dd></div>
        @if (book.publisher) { <div><dt>Editura</dt><dd>{{ book.publisher }}</dd></div> }
        @if (book.publicationYear) { <div><dt>An</dt><dd>{{ book.publicationYear }}</dd></div> }
        @if (book.pages) { <div><dt>Pagini</dt><dd>{{ book.pages }}</dd></div> }
        @if (book.isbn) { <div><dt>ISBN</dt><dd>{{ book.isbn }}</dd></div> }
      </dl>
      <footer class="slip-foot">
        <span class="slip-bars" aria-hidden="true">
          @for (w of bars; track $index) { <i [style.width.px]="w"></i> }
        </span>
        <span class="slip-stamp" [class.out]="book.availableCopies === 0">
          {{ book.availableCopies > 0 ? 'Disponibilă' : 'Împrumutată' }}
          <small>{{ book.availableCopies }} din {{ book.totalCopies }} ex.</small>
        </span>
      </footer>
    </article>
  `,
})
export class CatalogSlipComponent {
  @Input({ required: true }) book!: Book;

  get code(): string { return cota(this.book.id); }

  /** Latimi de bare (1-3 px) generate din ISBN sau din cota. */
  get bars(): number[] {
    let s = seedOf(this.book.isbn ?? this.code);
    const out: number[] = [];
    for (let i = 0; i < 34; i++) {
      s = Math.imul(s ^ (s >>> 15), 2246822507) >>> 0;
      out.push(1 + (s % 3));
    }
    return out;
  }
}
