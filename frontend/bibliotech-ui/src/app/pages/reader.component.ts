import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { errorMessage } from '../core/api';
import { BookService } from '../core/book.service';
import { Book } from '../core/models';
import { ReadingService } from '../core/reading.service';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

declare const pdfjsLib: any;

/** Cititor PDF in pagina: navigare, zoom, timp ramas de citit si memorarea paginii la care ai ramas. */
@Component({
  selector: 'app-reader',
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <a [routerLink]="['/books', bookId]" class="text-decoration-none small"><i class="bi bi-arrow-left"></i> Înapoi la carte</a>
      <div class="d-flex gap-2">
        <a class="btn btn-sm btn-outline-primary" [href]="downloadUrl" download><i class="bi bi-download me-1"></i> Descarcă PDF</a>
        <a class="btn btn-sm btn-success" [routerLink]="['/books', bookId]" fragment="biblioteci"><i class="bi bi-bookmark-plus me-1"></i> Împrumută</a>
      </div>
    </div>
    <h1 class="h4 mb-1">{{ book?.title }}</h1>
    <p class="text-muted small">{{ book?.authors?.join(', ') }}</p>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }
    @if (loading && !error) { <div class="text-center text-muted py-5"><div class="spinner-border"></div><div class="mt-2">Se încarcă cartea…</div></div> }

    @if (total > 0) {
      <div class="card card-body mb-3">
        <div class="d-flex flex-wrap align-items-center gap-3">
          <div class="btn-group">
            <button class="btn btn-outline-secondary" (click)="go(page - 1)" [disabled]="page <= 1"><i class="bi bi-chevron-left"></i></button>
            <button class="btn btn-outline-secondary" (click)="go(page + 1)" [disabled]="page >= total"><i class="bi bi-chevron-right"></i></button>
          </div>
          <div class="d-flex align-items-center gap-1">
            <input class="form-control form-control-sm" style="width:70px" type="number" min="1" [max]="total" [ngModel]="page" (change)="go(+$any($event.target).value)" />
            <span class="text-muted">/ {{ total }}</span>
          </div>
          <div class="btn-group btn-group-sm">
            <button class="btn btn-outline-secondary" (click)="zoomBy(-0.15)" aria-label="Micșorează"><i class="bi bi-zoom-out"></i></button>
            <button class="btn btn-outline-secondary" (click)="zoomBy(0.15)" aria-label="Mărește"><i class="bi bi-zoom-in"></i></button>
          </div>
          <div class="ms-auto text-end">
            <div class="fw-semibold"><i class="bi bi-hourglass-split"></i> {{ remainingText() }}</div>
            <div class="small text-muted">{{ percent() }}% citit · ritm estimat {{ pace() }}</div>
          </div>
        </div>
        <div class="progress mt-3" style="height:8px"><div class="progress-bar" [style.width.%]="percent()"></div></div>
      </div>
    }

    <div #wrap class="text-center" style="overflow:auto">
      <canvas #canvas class="shadow rounded-2 border" [hidden]="total === 0"></canvas>
    </div>
    <p class="text-muted small mt-3"><i class="bi bi-info-circle"></i> Cărțile digitale sunt oferite pentru consultare, respectând drepturile de autor. Folosește săgețile ← → pentru a schimba pagina.</p>
  `,
})
export class ReaderComponent implements OnInit, OnDestroy {
  @ViewChild('canvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('wrap', { static: true }) wrapRef!: ElementRef<HTMLDivElement>;

  bookId = 0;
  book: Book | null = null;
  page = 1;
  total = 0;
  loading = true;
  error = '';
  downloadUrl = '';

  private pdf: any;
  private zoom = 1;
  private renderToken = 0;
  private saveTimer: any;
  private lastTurn = Date.now();
  private secondsPerPage: number[] = [];
  private static readonly DEFAULT_MIN_PER_PAGE = 1.5;

  constructor(private route: ActivatedRoute, private books: BookService, private reading: ReadingService) {}

  ngOnInit(): void {
    this.bookId = Number(this.route.snapshot.paramMap.get('id'));
    this.downloadUrl = this.reading.pdfDownloadUrl(this.bookId);
    this.books.get(this.bookId).subscribe({
      next: b => {
        this.book = b;
        if (!b.hasPdf) { this.loading = false; this.error = 'Această carte nu are o variantă digitală.'; return; }
        this.reading.progress(this.bookId).subscribe({ next: p => this.open(Math.max(1, p.lastPage)), error: () => this.open(1) });
      },
      error: e => { this.loading = false; this.error = errorMessage(e); },
    });
  }

  ngOnDestroy(): void {
    this.flush();
    this.pdf?.destroy?.();
  }

  private async open(startPage: number): Promise<void> {
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js';
      const resp = await fetch(this.books.pdfUrl(this.bookId), { credentials: 'include' });
      if (!resp.ok) { throw new Error('PDF indisponibil'); }
      const data = new Uint8Array(await resp.arrayBuffer());
      this.pdf = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
      this.total = this.pdf.numPages;
      this.page = Math.min(startPage, this.total);
      this.loading = false;
      await this.render();
    } catch (e) {
      this.loading = false;
      this.error = 'Nu am putut deschide PDF-ul. Încearcă să îl descarci.';
    }
  }

  private async render(): Promise<void> {
    if (!this.pdf) { return; }
    const token = ++this.renderToken;
    const pg = await this.pdf.getPage(this.page);
    const base = pg.getViewport({ scale: 1 });
    const width = Math.max(300, this.wrapRef.nativeElement.clientWidth - 4);
    const scale = (width / base.width) * this.zoom;
    const vp = pg.getViewport({ scale });
    const dpr = window.devicePixelRatio || 1;
    const canvas = this.canvasRef.nativeElement;
    if (token !== this.renderToken) { return; }
    canvas.width = Math.floor(vp.width * dpr);
    canvas.height = Math.floor(vp.height * dpr);
    canvas.style.width = `${Math.floor(vp.width)}px`;
    canvas.style.height = `${Math.floor(vp.height)}px`;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    await pg.render({ canvasContext: ctx, viewport: vp }).promise;
  }

  go(p: number): void {
    if (!this.total || !Number.isFinite(p)) { return; }
    const next = Math.min(this.total, Math.max(1, Math.round(p)));
    if (next === this.page) { return; }
    // ritmul real: cat a stat cititorul pe pagina anterioara (ignoram sariturile mari si pauzele lungi)
    const sec = (Date.now() - this.lastTurn) / 1000;
    if (Math.abs(next - this.page) === 1 && sec >= 5 && sec <= 600) {
      this.secondsPerPage.push(sec);
      if (this.secondsPerPage.length > 10) { this.secondsPerPage.shift(); }
    }
    this.lastTurn = Date.now();
    this.page = next;
    void this.render();
    window.scrollTo({ top: 0 });
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 1500);
  }

  zoomBy(d: number): void {
    this.zoom = Math.min(2.5, Math.max(0.5, this.zoom + d));
    void this.render();
  }

  @HostListener('window:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') { return; }
    if (e.key === 'ArrowRight') { this.go(this.page + 1); }
    if (e.key === 'ArrowLeft') { this.go(this.page - 1); }
  }

  @HostListener('window:resize')
  onResize(): void { void this.render(); }

  private flush(): void {
    clearTimeout(this.saveTimer);
    if (this.total > 0) {
      this.reading.saveProgress(this.bookId, this.page, this.total).subscribe({ error: () => {} });
    }
  }

  /** Minute pe pagina: media ritmului real dupa 3 pagini citite, altfel o estimare implicita. */
  private minPerPage(): number {
    if (this.secondsPerPage.length >= 3) {
      const avg = this.secondsPerPage.reduce((a, b) => a + b, 0) / this.secondsPerPage.length;
      return Math.min(5, Math.max(0.3, avg / 60));
    }
    return ReaderComponent.DEFAULT_MIN_PER_PAGE;
  }

  pace(): string {
    return this.secondsPerPage.length >= 3 ? `${Math.round(this.minPerPage() * 60)} s/pagină (al tău)` : '~1,5 min/pagină';
  }

  percent(): number {
    return this.total ? Math.round((100 * this.page) / this.total) : 0;
  }

  remainingText(): string {
    const left = Math.max(0, this.total - this.page);
    if (left === 0) { return 'Ai terminat cartea!'; }
    const min = Math.round(left * this.minPerPage());
    if (min < 1) { return 'Mai puțin de un minut de citit'; }
    if (min < 60) { return `Mai ai de citit ~${min} min`; }
    const h = Math.floor(min / 60);
    return `Mai ai de citit ~${h} h ${min % 60} min`;
  }
}
