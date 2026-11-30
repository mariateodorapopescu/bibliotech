import { ChangeDetectionStrategy, Component, ElementRef, Input, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { fileUrl } from '../core/api';
import { Book } from '../core/models';
import { GenCoverDirective } from './gen-cover.directive';

/** Cota (numarul de raft) de pe cotor si de pe fisa de catalog, ex. EX-027. */
export function cota(id: number): string {
  return 'EX-' + String(id).padStart(3, '0');
}

const REST_Y = -22; // unghiul de repaus: se vad coperta si marginea paginilor
const REST_X = 4;

/**
 * Carte 3D reala (fata, spate, cotor, bloc de pagini, margine de sus), construita cu CSS preserve-3d.
 * - fara [drag]: se inclina dupa cursor (doar cu mouse; pe touch si cu "reduce motion" ramane in repaus);
 * - cu [drag]: se roteste tragand cu mouse-ul sau cu degetul, sau cu sagetile (are tabindex).
 * Evenimentele de pointer ruleaza in afara zonei Angular, ca sa nu declanseze detectia schimbarilor la fiecare miscare.
 */
@Component({
  selector: 'app-book-3d',
  imports: [GenCoverDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'b3-host' },
  template: `
    <div class="b3-persp" #persp>
      <div class="b3" #model [class.sm]="size === 'sm'" [class.lg]="size === 'lg'" [class.drag]="drag" [appGenCover]="book.title"
           [attr.role]="drag ? 'group' : null" [attr.tabindex]="drag ? 0 : null" [attr.aria-hidden]="drag ? null : 'true'"
           [attr.aria-label]="drag ? 'Model 3D al cărții ' + book.title + '. Rotește-l cu săgețile stânga și dreapta.' : null"
           (keydown)="key($event)">
        <div class="b3-f b3-front">
          @if (img) {
            <img [src]="img" alt="" draggable="false" (error)="imgFailed = true" />
          } @else {
            <span class="book-cover-empty" [appGenCover]="book.title"><b>{{ book.title }}</b><i>{{ book.authors.join(', ') }}</i></span>
          }
          <span class="b3-crease"></span><span class="b3-sheen"></span>
        </div>
        <div class="b3-f b3-back">
          <span class="b3-back-top">{{ code }} · {{ book.categoryName }}</span>
          <p>{{ blurb }}</p>
          <span class="b3-back-foot"><span>{{ book.isbn ? 'ISBN ' + book.isbn : '' }}</span><span>{{ book.pages ? book.pages + ' p.' : '' }}</span></span>
        </div>
        <div class="b3-spine"><span class="b3-sp-code">{{ code }}</span><span class="b3-sp-title">{{ book.title }}</span><span class="b3-sp-code">{{ book.publicationYear ?? '' }}</span></div>
        <div class="b3-pages"></div>
        <div class="b3-top"></div>
      </div>
    </div>
    @if (controls) {
      <div class="b3-ctl" role="group" aria-label="Privește cartea din alt unghi">
        @for (v of views; track v.label) {
          <button type="button" class="chip" (click)="show(v.ry)">{{ v.label }}</button>
        }
      </div>
      <p class="b3-hint">Trage cartea cu mouse-ul sau cu degetul ca s-o răsucești.</p>
    }
  `,
})
export class Book3dComponent implements OnInit, OnDestroy {
  @Input({ required: true }) book!: Book;
  @Input() size: 'sm' | 'md' | 'lg' = 'md';
  /** Trage pentru a roti (pagina cartii). Fara el, cartea doar se inclina dupa cursor. */
  @Input() drag = false;
  /** Butoane „Față / Cotor / Pagini / Spate”. */
  @Input() controls = false;
  /** Imagine de copertă mai mare, daca exista; altfel miniatura cartii. */
  @Input() src: string | null | undefined = null;

  @ViewChild('model', { static: true }) model!: ElementRef<HTMLElement>;
  @ViewChild('persp', { static: true }) persp!: ElementRef<HTMLElement>;

  imgFailed = false;
  readonly views = [
    { label: 'Față', ry: REST_Y },
    { label: 'Cotor', ry: 90 },
    { label: 'Pagini', ry: -90 },
    { label: 'Spate', ry: 180 },
  ];

  private ry = REST_Y;
  private rx = REST_X;
  private down$ = false;
  private lastX = 0;
  private lastY = 0;
  private off: (() => void)[] = [];
  private readonly fine =
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private zone: NgZone) {}

  get img(): string | null {
    return this.imgFailed ? null : (this.src ?? fileUrl(this.book.thumbnailId ?? this.book.coverImageId));
  }
  get code(): string { return cota(this.book.id); }
  get blurb(): string {
    const d = (this.book.description ?? '').trim();
    return d ? (d.length > 170 ? d.slice(0, 170).trimEnd() + '…' : d) : 'Carte din catalogul BiblioTech.';
  }

  ngOnInit(): void {
    const el = this.persp.nativeElement;
    this.zone.runOutsideAngular(() => {
      this.on(el, 'pointermove', e => this.move(e as PointerEvent));
      this.on(el, 'pointerleave', () => this.leave());
      this.on(el, 'pointerdown', e => this.press(e as PointerEvent));
      this.on(el, 'pointerup', e => this.release(e as PointerEvent));
      this.on(el, 'pointercancel', e => this.release(e as PointerEvent));
    });
  }

  ngOnDestroy(): void {
    this.off.forEach(fn => fn());
  }

  key(e: KeyboardEvent): void {
    if (!this.drag) { return; }
    const step: Record<string, [number, number]> = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] };
    const s = step[e.key];
    if (!s) { return; }
    e.preventDefault();
    this.ry += s[0];
    this.rx = Math.max(-35, Math.min(35, this.rx + s[1]));
    this.apply();
  }

  /** Aduce cartea pe fata aleasa, pe drumul cel mai scurt (fara sa se invarta inapoi). */
  show(target: number): void {
    this.ry = target + 360 * Math.round((this.ry - target) / 360);
    this.rx = REST_X;
    this.apply();
  }

  private on(el: HTMLElement, type: string, fn: (e: Event) => void): void {
    el.addEventListener(type, fn);
    this.off.push(() => el.removeEventListener(type, fn));
  }

  private move(e: PointerEvent): void {
    if (this.drag) {
      if (!this.down$) { return; }
      this.ry += (e.clientX - this.lastX) * 0.6;
      this.rx = Math.max(-35, Math.min(35, this.rx - (e.clientY - this.lastY) * 0.4));
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.apply();
      return;
    }
    if (!this.fine || e.pointerType !== 'mouse') { return; }
    const r = this.persp.nativeElement.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    this.ry = REST_Y + x * 44;
    this.rx = REST_X - y * 16;
    const m = this.model.nativeElement;
    m.style.setProperty('--mx', (x + 0.5) * 100 + '%');
    m.style.setProperty('--my', (y + 0.5) * 100 + '%');
    this.apply();
  }

  private leave(): void {
    if (this.drag) { return; }
    this.ry = REST_Y;
    this.rx = REST_X;
    this.apply();
  }

  private press(e: PointerEvent): void {
    if (!this.drag || (e.pointerType === 'mouse' && e.button !== 0)) { return; }
    this.down$ = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    try { this.persp.nativeElement.setPointerCapture(e.pointerId); } catch { /* browserul nu permite captura */ }
    this.model.nativeElement.classList.add('dragging');
  }

  private release(e: PointerEvent): void {
    if (!this.down$) { return; }
    this.down$ = false;
    try { this.persp.nativeElement.releasePointerCapture(e.pointerId); } catch { /* deja eliberat */ }
    this.model.nativeElement.classList.remove('dragging');
  }

  private apply(): void {
    const m = this.model.nativeElement;
    m.style.setProperty('--ry', this.ry + 'deg');
    m.style.setProperty('--rx', this.rx + 'deg');
  }
}
