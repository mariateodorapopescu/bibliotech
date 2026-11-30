import { Directive, Input } from '@angular/core';

/** Hash scurt si stabil: acelasi titlu da mereu aceeasi imagine, fara sa tinem nimic pe server. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Coperta generata pentru cartile fara imagine: alege un ornament (6 variante) si o mica
 * schimbare de nuanta fata de accent. Stilul efectiv sta in styles.css (.shelf-cover-empty / .book-cover-empty).
 */
@Directive({
  selector: '[appGenCover]',
  host: { '[attr.data-pat]': 'pattern', '[style.--ch]': 'hue' },
})
export class GenCoverDirective {
  pattern = '0';
  hue = '0';

  @Input('appGenCover') set title(value: string | null | undefined) {
    const h = hash(value ?? '');
    this.pattern = String(h % 6);
    this.hue = String(((h >>> 3) % 9) * 9 - 36); // de la -36 la +36 grade in jurul accentului
  }
}
