import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { BookView, saveView } from './view-pref';

/** Comutator Grila / Galerie 3D / Raft 3D; alegerea se tine minte in browser. */
@Component({
  selector: 'app-view-switch',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="view-switch" role="group" aria-label="Mod de afișare a cărților">
      @for (v of list(); track v.key) {
        <button type="button" class="chip" [class.active]="view === v.key" [attr.aria-pressed]="view === v.key" (click)="pick(v.key)">
          <i class="bi" [class]="v.icon" aria-hidden="true"></i> {{ v.label }}
        </button>
      }
    </div>
  `,
})
export class ViewSwitchComponent {
  @Input() view: BookView = 'grid';
  /** Modurile permise; null = toate. Raftul 3D e doar pentru catalog si categorii. */
  @Input() only: BookView[] | null = null;
  /** false = alegerea nu se salveaza ca preferinta comuna (ex. la recomandate). */
  @Input() persist = true;
  @Output() viewChange = new EventEmitter<BookView>();

  readonly views: { key: BookView; label: string; icon: string }[] = [
    { key: 'grid', label: 'Grilă', icon: 'bi-grid-3x3-gap' },
    { key: 'gallery', label: 'Galerie 3D', icon: 'bi-box' },
    { key: 'rack', label: 'Raft 3D', icon: 'bi-bookshelf' },
  ];

  list(): { key: BookView; label: string; icon: string }[] {
    return this.only ? this.views.filter(v => this.only!.includes(v.key)) : this.views;
  }

  pick(v: BookView): void {
    if (this.persist) { saveView(v); }
    this.viewChange.emit(v);
  }
}
