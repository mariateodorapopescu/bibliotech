import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';

/** Butoane de paginare. page incepe de la 0. */
@Component({
  selector: 'app-paginator',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (totalPages > 1) {
      <nav class="d-flex justify-content-center align-items-center gap-3 my-4" aria-label="Paginare">
        <button class="btn btn-outline-secondary btn-sm" [disabled]="page === 0" (click)="go(page - 1)">
          ← Înapoi
        </button>
        <span class="text-muted small" aria-live="polite">Pagina {{ page + 1 }} din {{ totalPages }}</span>
        <button class="btn btn-outline-secondary btn-sm" [disabled]="page >= totalPages - 1" (click)="go(page + 1)">
          Înainte →
        </button>
      </nav>
    }
  `,
})
export class PaginatorComponent {
  @Input() page = 0;
  @Input() totalPages = 0;
  @Output() pageChange = new EventEmitter<number>();

  go(p: number): void {
    this.pageChange.emit(p);
  }
}
