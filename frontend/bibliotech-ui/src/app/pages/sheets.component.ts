import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../core/api';
import { ReadingSheet } from '../core/models';
import { SheetService } from '../core/sheet.service';
import { ToastService } from '../core/toast.service';
import { SheetCardComponent } from '../shared/sheet-card.component';
import { SheetEditorComponent } from '../shared/sheet-editor.component';

/** „Fișele mele de lectură”: notițele personale despre cărți, pe hârtie de caiet. Fișele noi se pornesc de pe pagina unei cărți. */
@Component({
  selector: 'app-sheets',
  imports: [RouterLink, SheetCardComponent, SheetEditorComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h1 class="h3 mb-1"><i class="bi bi-journal-text text-primary" aria-hidden="true"></i> Fișele mele de lectură</h1>
    <p class="text-muted">Citate preferate și impresii despre cărțile citite. Fișele sunt private: le vezi doar tu.</p>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

    @if (loading) {
      <div class="nb-grid" aria-busy="true" aria-label="Se încarcă fișele">
        @for (i of [1,2,3]; track i) { <div class="nb nb-skeleton"><div class="skeleton skeleton-line short"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line"></div></div> }
      </div>
    } @else if (sheets.length === 0 && !error) {
      <div class="empty-state">
        <i class="bi bi-journal-text" aria-hidden="true"></i>
        <p>Nu ai nicio fișă de lectură încă. Deschide o carte din catalog și adaugă citatul preferat sau notițele tale.</p>
        <a routerLink="/books" class="btn btn-soft">Mergi la catalog</a>
      </div>
    } @else {
      <div class="nb-grid">
        @for (s of sheets; track s.id; let i = $index) {
          @if (editingId === s.id) {
            <app-sheet-editor [bookId]="s.bookId" [bookTitle]="s.bookTitle" [sheet]="s" (saved)="onSaved($event)" (cancelled)="editingId = null" />
          } @else {
            <app-sheet-card class="enter" [style.--i]="i" [sheet]="s" [tilt]="tiltFor(i)" (edit)="editingId = s.id" (remove)="remove(s)" />
          }
        }
      </div>
    }
  `,
})
export class SheetsComponent implements OnInit {
  sheets: ReadingSheet[] = [];
  loading = true;
  error = '';
  editingId: number | null = null;

  constructor(private api: SheetService, private toasts: ToastService) {}

  ngOnInit(): void {
    this.api.mine().subscribe({
      next: s => { this.sheets = s; this.loading = false; },
      error: e => { this.error = errorMessage(e); this.loading = false; },
    });
  }

  /** Inclinari mici si stabile, ca niste foi puse una langa alta. */
  tiltFor(i: number): number {
    return [-0.7, 0.5, -0.3, 0.8, -0.5, 0.3][i % 6];
  }

  onSaved(s: ReadingSheet): void {
    this.sheets = [s, ...this.sheets.filter(x => x.id !== s.id)];
    this.editingId = null;
  }

  remove(s: ReadingSheet): void {
    this.api.remove(s.bookId).subscribe({
      next: () => { this.sheets = this.sheets.filter(x => x.id !== s.id); this.toasts.success('Fișa a fost ștearsă.'); },
      error: e => this.toasts.error(errorMessage(e)),
    });
  }
}
