import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { fileUrl } from '../core/api';
import { Book } from '../core/models';
import { Book3dComponent } from './book3d.component';
import { GenCoverDirective } from './gen-cover.directive';
import { BookView } from './view-pref';

/**
 * Lista de carti in trei moduri: Grila (raftul cu coperti), Galerie 3D (carti care se inclina dupa cursor) si
 * Raft 3D (cotoare care se trag de pe raft). E aceeasi in catalog, in categorii si la recomandate.
 * [reasons] (optional) adauga sub fiecare carte o linie, de ex. motivul recomandarii.
 */
@Component({
  selector: 'app-book-views',
  imports: [RouterLink, GenCoverDirective, Book3dComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { '[style.opacity]': 'dim ? 0.5 : 1', style: 'display:block; transition: opacity .15s' },
  template: `
    @switch (view) {
      @case ('gallery') {
        <div class="gal3d">
          @for (b of books; track b.id; let i = $index) {
            <a class="gal3d-item enter" [routerLink]="['/books', b.id]" [style.--i]="i % 12">
              <app-book-3d [book]="b" size="md" />
              <span class="gal3d-cap">
                <b>{{ b.title }}</b>
                <span>{{ b.authors.join(', ') }}</span>
                <span class="shelf-avail"><span class="avail-dot" [class.none]="b.availableCopies === 0"></span>{{ b.availableCopies > 0 ? b.availableCopies + ' disponibile' : 'Indisponibilă' }}</span>
                @if (reasons[b.id]) { <span class="shelf-reason">{{ reasons[b.id] }}</span> }
              </span>
            </a>
          }
        </div>
      }
      @case ('rack') {
        <div class="rack3d">
          @for (row of rows; track $index) {
            <div class="rack3d-row">
              <div class="rack3d-books">
                @for (b of row; track b.id) {
                  <a class="rk" [routerLink]="['/books', b.id]" [appGenCover]="b.title" [attr.aria-label]="b.title + ', ' + b.authors.join(', ')"
                     [style.--sw]="spineW(b) + 'px'" [style.--sh]="spineH(b) + 'px'" [style.--fw]="frontW(b) + 'px'">
                    <span class="rk-body" aria-hidden="true">
                      <span class="rk-spine"><b>{{ b.title }}</b><small>{{ b.publicationYear ?? '' }}</small></span>
                      <span class="rk-front">
                        @if (thumb(b)) { <img [src]="thumb(b)" alt="" /> } @else { <b>{{ b.title }}</b><i>{{ b.authors.join(', ') }}</i> }
                      </span>
                      <span class="rk-top"></span>
                    </span>
                  </a>
                }
              </div>
              <div class="rack3d-plank"></div>
            </div>
          }
        </div>
        <p class="rack3d-hint">Treci cu cursorul peste un cotor (sau navighează cu Tab) ca să tragi cartea de pe raft. Click o deschide.</p>
      }
      @default {
        <div class="shelf">
          @for (b of books; track b.id) {
            <a class="shelf-item" [routerLink]="['/books', b.id]">
              <div class="shelf-stand">
                <div class="shelf-book">
                  @if (thumb(b)) {
                    <img [src]="thumb(b)" class="shelf-cover" [alt]="'Coperta cărții ' + b.title" loading="lazy" />
                  } @else {
                    <span class="shelf-cover shelf-cover-empty" [appGenCover]="b.title" aria-hidden="true"><b>{{ b.title }}</b><i>{{ b.authors.join(', ') }}</i></span>
                  }
                </div>
              </div>
              <div class="shelf-caption">
                <p class="shelf-title">{{ b.title }}</p>
                <p class="shelf-author">{{ b.authors.join(', ') }}</p>
                <span class="shelf-avail"><span class="avail-dot" [class.none]="b.availableCopies === 0"></span>{{ b.availableCopies > 0 ? b.availableCopies + ' disponibile' : 'Indisponibilă' }}</span>
                @if (reasons[b.id]) { <p class="shelf-reason">{{ reasons[b.id] }}</p> }
              </div>
            </a>
          }
        </div>
      }
    }
  `,
})
export class BookViewsComponent {
  @Input() set books(value: Book[]) {
    this._books = value;
    this.rows = this.chunk(value);
  }
  get books(): Book[] { return this._books; }
  @Input() view: BookView = 'grid';
  @Input() reasons: Record<number, string> = {};
  /** Estompeaza lista cat timp se incarca alta pagina. */
  @Input() dim = false;

  rows: Book[][] = [];
  private _books: Book[] = [];

  thumb(b: Book): string | null { return fileUrl(b.thumbnailId); }

  /** Cartile se aseaza pe rafturi, cate o latime de ecran (6–14 pe raft). */
  private chunk(list: Book[]): Book[][] {
    const per = Math.min(14, Math.max(6, Math.floor((window.innerWidth - 140) / 62)));
    const out: Book[][] = [];
    for (let i = 0; i < list.length; i += per) { out.push(list.slice(i, i + per)); }
    return out;
  }

  /** Grosimea cotorului urmeaza numarul de pagini; inaltimea variaza stabil dupa id. */
  spineW(b: Book): number { return Math.round(Math.min(66, Math.max(40, 30 + (b.pages ?? 240) / 11))); }
  spineH(b: Book): number { return 236 + ((b.id * 37) % 6) * 12; }
  frontW(b: Book): number { return 150 + ((b.id * 13) % 3) * 12; }
}
