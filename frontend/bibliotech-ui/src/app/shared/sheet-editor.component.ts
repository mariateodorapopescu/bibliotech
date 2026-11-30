import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { errorMessage } from '../core/api';
import { ReadingSheet } from '../core/models';
import { SheetService } from '../core/sheet.service';
import { ToastService } from '../core/toast.service';

/** Formularul fisei de lectura (citat preferat, pagina, impresii), pe hartie de caiet. Cel putin citatul sau notitele trebuie completate. */
@Component({
  selector: 'app-sheet-editor',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <form class="nb nb-form" (ngSubmit)="save()" [attr.aria-label]="'Fișa de lectură pentru ' + bookTitle">
      <h3 class="nb-form-title">{{ sheet ? 'Editează fișa de lectură' : 'Fișă nouă de lectură' }}</h3>
      <p class="nb-author">{{ bookTitle }}</p>

      <label class="nb-label" [for]="'q' + bookId">Citat preferat <span class="nb-opt">(opțional dacă scrii notițe)</span></label>
      <textarea class="nb-field" [id]="'q' + bookId" name="quote" rows="2" maxlength="500" [(ngModel)]="quote"></textarea>
      <span class="nb-count" [class.warn]="quote.length > 450">{{ quote.length }} / 500</span>

      <div class="nb-row">
        <div>
          <label class="nb-label" [for]="'p' + bookId">Pagina citatului</label>
          <input class="nb-field nb-page" [id]="'p' + bookId" name="page" type="number" min="1" inputmode="numeric" [(ngModel)]="page" [disabled]="!quote.trim()" />
        </div>
      </div>

      <label class="nb-label" [for]="'n' + bookId">Impresii și notițe personale</label>
      <textarea class="nb-field" [id]="'n' + bookId" name="notes" rows="6" maxlength="4000" [(ngModel)]="notes"></textarea>
      <span class="nb-count" [class.warn]="notes.length > 3600">{{ notes.length }} / 4000</span>

      @if (error) { <p class="nb-error" role="alert">{{ error }}</p> }
      <div class="nb-actions nb-actions-form">
        <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving || (!quote.trim() && !notes.trim())">{{ saving ? 'Se salvează…' : 'Salvează fișa' }}</button>
        <button type="button" class="nb-link" (click)="cancelled.emit()">Renunță</button>
      </div>
    </form>
  `,
})
export class SheetEditorComponent implements OnInit {
  @Input({ required: true }) bookId!: number;
  @Input({ required: true }) bookTitle!: string;
  @Input() sheet: ReadingSheet | null = null;
  @Output() saved = new EventEmitter<ReadingSheet>();
  @Output() cancelled = new EventEmitter<void>();

  quote = '';
  page: number | null = null;
  notes = '';
  saving = false;
  error = '';

  constructor(private api: SheetService, private toasts: ToastService) {}

  ngOnInit(): void {
    this.quote = this.sheet?.favouriteQuote ?? '';
    this.page = this.sheet?.quotePage ?? null;
    this.notes = this.sheet?.notes ?? '';
  }

  save(): void {
    if (this.saving) { return; }
    this.saving = true;
    this.error = '';
    const page = this.quote.trim() && this.page && this.page >= 1 ? Math.floor(this.page) : null;
    this.api.save(this.bookId, {
      favouriteQuote: this.quote.trim() || null,
      quotePage: page,
      notes: this.notes.trim() || null,
    }).subscribe({
      next: s => { this.saving = false; this.toasts.success('Fișa de lectură a fost salvată.'); this.saved.emit(s); },
      error: e => { this.saving = false; this.error = errorMessage(e); },
    });
  }
}
