import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, Input, NgZone, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReadingSheet, User } from '../core/models';
import { SheetService } from '../core/sheet.service';

/**
 * Caietul de lectura: coperta cu eticheta (numele tau, cate fise si citate ai), care se inclina dupa cursor si se intoarce
 * ca sa arate ultima fisa de lectura. Cartela cu stampile de langa el numara filele completate (cartile returnate).
 */
@Component({
  selector: 'app-notebook-cover',
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'nbc-wrap' },
  template: `
    <div class="nbc" [class.flipped]="flipped">
      <div class="nbc-face nbc-front" [attr.inert]="flipped ? '' : null">
        <span class="nbc-band" aria-hidden="true"></span>
        <div class="nbc-label">
          <span class="nbc-kind">Caiet de lectură</span>
          <span class="nbc-name">{{ fullName }}</span>
          <span class="nbc-count">{{ countText() }}</span>
        </div>
        <a class="nbc-open" routerLink="/sheets">Deschide caietul <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
      </div>
      <div class="nbc-face nbc-back" [attr.inert]="flipped ? null : ''">
        @if (last(); as s) {
          <span class="nbc-back-head">Ultima fișă · {{ s.updatedAt | date: 'dd.MM.yyyy' }}</span>
          <a class="nbc-back-title" [routerLink]="['/books', s.bookId]">{{ s.bookTitle }}</a>
          @if (s.favouriteQuote) { <p class="nbc-quote">„{{ s.favouriteQuote }}”</p> }
          @else if (s.notes) { <p class="nbc-notes">{{ excerpt(s.notes) }}</p> }
          <a class="nbc-open" routerLink="/sheets">Toate fișele <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
        } @else {
          <span class="nbc-back-head">Caiet nou</span>
          <p class="nbc-notes">Nicio fișă încă. Deschide o carte și scrie citatul preferat sau câteva impresii.</p>
          <a class="nbc-open" routerLink="/books">Alege o carte <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
        }
      </div>
      <button type="button" class="nbc-flip" (click)="flipped = !flipped" [attr.aria-pressed]="flipped"
              [attr.aria-label]="flipped ? 'Arată coperta caietului' : 'Întoarce caietul și vezi ultima fișă'">
        <i class="bi bi-arrow-repeat" aria-hidden="true"></i>
      </button>
    </div>
  `,
})
export class NotebookCoverComponent implements OnInit, OnDestroy {
  @Input({ required: true }) user!: User;
  flipped = false;
  sheets: ReadingSheet[] = [];

  private off: (() => void)[] = [];
  private readonly fine =
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone, private api: SheetService, private cd: ChangeDetectorRef) {}

  get fullName(): string { return (this.user.firstName + ' ' + this.user.lastName).trim(); }

  last(): ReadingSheet | null { return this.sheets[0] ?? null; }

  countText(): string {
    const n = this.sheets.length;
    if (n === 0) { return 'Caiet nou, încă fără fișe'; }
    const q = this.sheets.filter(s => s.favouriteQuote).length;
    return n + (n === 1 ? ' fișă' : ' fișe') + ' · ' + q + (q === 1 ? ' citat' : ' citate');
  }

  excerpt(text: string): string { return text.length > 150 ? text.slice(0, 150).trimEnd() + '…' : text; }

  ngOnInit(): void {
    this.api.mine().subscribe({ next: s => { this.sheets = s; this.cd.markForCheck(); }, error: () => {} });
    if (!this.fine) { return; }
    const el = this.host.nativeElement;
    const card = el.firstElementChild as HTMLElement;
    this.zone.runOutsideAngular(() => {
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty('--ty', (x * 10).toFixed(2) + 'deg');
        card.style.setProperty('--tx', (-y * 8).toFixed(2) + 'deg');
        card.style.setProperty('--mx', (x + 0.5) * 100 + '%');
        card.style.setProperty('--my', (y + 0.5) * 100 + '%');
      };
      const leave = () => { card.style.setProperty('--ty', '0deg'); card.style.setProperty('--tx', '0deg'); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      this.off.push(() => el.removeEventListener('pointermove', move), () => el.removeEventListener('pointerleave', leave));
    });
  }

  ngOnDestroy(): void {
    this.off.forEach(fn => fn());
  }
}
