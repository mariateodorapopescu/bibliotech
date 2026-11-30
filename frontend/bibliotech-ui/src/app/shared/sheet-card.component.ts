import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReadingSheet } from '../core/models';
import { cota } from './book3d.component';

/**
 * Fisa de lectura pe hartie de caiet: linii, margine rosie, gaura de capsator, usor inclinata.
 * Stergerea cere confirmare numita (cu titlul cartii); „Păstrează” e butonul focalizat, iar Escape renunta.
 */
@Component({
  selector: 'app-sheet-card',
  imports: [DatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { '[style.--tilt]': 'tilt + "deg"' },
  template: `
    <article class="nb" [class.confirming]="confirming">
      <header class="nb-head">
        <span class="nb-code">{{ code }} · {{ sheet.updatedAt | date: 'dd.MM.yyyy' }}</span>
        @if (sheet.categoryName) { <span class="nb-cat">{{ sheet.categoryName }}</span> }
      </header>
      @if (showBook) {
        <h3 class="nb-title"><a [routerLink]="['/books', sheet.bookId]">{{ sheet.bookTitle }}</a></h3>
        <p class="nb-author">{{ sheet.authors.join(', ') }}</p>
      }
      @if (sheet.favouriteQuote) {
        <blockquote class="nb-quote">
          <p>„{{ sheet.favouriteQuote }}”</p>
          @if (sheet.quotePage) { <cite>pagina {{ sheet.quotePage }}</cite> }
        </blockquote>
      }
      @if (sheet.notes) { <p class="nb-notes">{{ sheet.notes }}</p> }
      <footer class="nb-actions" (keydown.escape)="confirming = false">
        @if (!confirming) {
          <button type="button" class="nb-link" (click)="edit.emit()">Editează</button>
          <button type="button" class="nb-link danger" (click)="ask()">Șterge</button>
        } @else {
          <span class="nb-ask" role="alert">Ștergi fișa pentru „{{ sheet.bookTitle }}”?</span>
          <button #keep type="button" class="nb-link" (click)="confirming = false">Păstrează</button>
          <button type="button" class="nb-link danger" (click)="remove.emit()">Șterge fișa</button>
        }
      </footer>
    </article>
  `,
})
export class SheetCardComponent {
  @Input({ required: true }) sheet!: ReadingSheet;
  /** Pe pagina cartii titlul e deja pe ecran, deci se poate ascunde. */
  @Input() showBook = true;
  @Input() tilt = -0.6;
  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  @ViewChild('keep') keep?: ElementRef<HTMLButtonElement>;

  confirming = false;

  get code(): string { return cota(this.sheet.bookId); }

  ask(): void {
    this.confirming = true;
    setTimeout(() => this.keep?.nativeElement.focus());
  }
}
