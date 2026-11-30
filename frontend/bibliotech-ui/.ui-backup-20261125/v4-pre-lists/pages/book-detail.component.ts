import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { errorMessage, fileUrl } from '../core/api';
import { AuthService } from '../core/auth.service';
import { BookService } from '../core/book.service';
import { LoanService } from '../core/loan.service';
import { AppointmentService } from '../core/appointment.service';
import { ToastService } from '../core/toast.service';
import { celebrate } from '../core/confetti';
import { Book, BookStock, Slot } from '../core/models';
import { LibraryService, distanceKm } from '../core/library.service';
import { ReadingService } from '../core/reading.service';
import { BookReviews } from '../core/models';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { StarsComponent } from '../shared/stars.component';
import { TiltDirective } from '../shared/tilt.directive';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-book-detail',
  imports: [FormsModule, RouterLink, StarsComponent, TiltDirective, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <a routerLink="/books" class="text-decoration-none small"><i class="bi bi-arrow-left"></i> Înapoi la catalog</a>
    @if (error) {
      <div class="alert alert-danger mt-3" role="alert">{{ error }}</div>
    }
    @if (book) {
      <div class="row mt-3 g-4 g-lg-5">
        <div class="col-md-4" data-aos="fade-right">
          <div class="cover-3d" appTilt>
            @if (cover()) {
              <img [src]="cover()" class="img-fluid rounded-4 w-100" style="box-shadow:0 30px 50px -20px rgba(79,70,229,.6)" [alt]="book.title" />
            } @else {
              <div class="book-cover book-cover-empty d-flex align-items-center justify-content-center rounded-4"><i class="bi bi-journal-bookmark"></i><span>Fără copertă</span></div>
            }
          </div>
        </div>
        <div class="col-md-8" data-aos="fade-left">
          <span class="badge text-bg-primary mb-2">{{ book.categoryName }}</span>
          <h1 class="h2 mb-1">{{ book.title }}</h1>
          <p class="text-muted fs-5 mb-1">{{ book.authors.join(', ') }}</p>
          <p class="mb-2">
            <app-stars [value]="rv?.average ?? 0" size="1.2rem"></app-stars>
            <span class="ms-1 fw-semibold">{{ rv?.count ? rv?.average?.toFixed(1) : '' }}</span>
            <span class="text-muted small ms-1">({{ rv?.count ?? 0 }} {{ rv?.count === 1 ? 'recenzie' : 'recenzii' }})</span>
          </p>
          <p class="mb-3">
            <span class="avail-dot" [class.none]="book.availableCopies === 0"></span>
            <strong>{{ book.availableCopies }}</strong> din {{ book.totalCopies }} exemplare disponibile
          </p>
          @if (book.description) { <p class="lead fs-6">{{ book.description }}</p> }
          <div class="card mb-3"><div class="card-body py-2">
            <table class="table table-sm table-borderless mb-0">
              <tbody>
                @if (book.isbn) { <tr><th class="text-muted fw-normal pe-4">ISBN</th><td>{{ book.isbn }}</td></tr> }
                @if (book.publisher) { <tr><th class="text-muted fw-normal pe-4">Editura</th><td>{{ book.publisher }}</td></tr> }
                @if (book.collectionName) { <tr><th class="text-muted fw-normal pe-4">Colecția</th><td>{{ book.collectionName }}</td></tr> }
                @if (book.edition) { <tr><th class="text-muted fw-normal pe-4">Ediția</th><td>{{ book.edition }}</td></tr> }
                @if (book.translator) { <tr><th class="text-muted fw-normal pe-4">Traducător</th><td>{{ book.translator }}</td></tr> }
                @if (book.publicationYear) { <tr><th class="text-muted fw-normal pe-4">An apariție</th><td>{{ book.publicationYear }}</td></tr> }
                @if (book.pages) { <tr><th class="text-muted fw-normal pe-4">Pagini</th><td>{{ book.pages }}</td></tr> }
                @if (book.format) { <tr><th class="text-muted fw-normal pe-4">Format</th><td>{{ book.format }}</td></tr> }
                <tr><th class="text-muted fw-normal pe-4">Copertă</th><td>{{ book.coverType === 'HARDCOVER' ? 'Cartonată' : 'Broșată' }}</td></tr>
              </tbody>
            </table>
          </div></div>
          <div class="d-flex flex-wrap gap-2 mb-2">
            @if (book.hasPdf) {
              <a class="btn btn-primary" [routerLink]="['/books', book.id, 'read']"><i class="bi bi-book me-1"></i> Citește aici</a>
              <a class="btn btn-outline-primary" [href]="downloadUrl()" download><i class="bi bi-download me-1"></i> Descarcă PDF</a>
            }
            @if (auth.user?.role === 'USER') {
              <button class="btn btn-success" (click)="scrollToLibraries()"><i class="bi bi-bookmark-plus me-1"></i> Împrumută</button>
            }
          </div>
          @if (requestInfo) { <div class="alert alert-success mt-3 mb-0" role="status">{{ requestInfo }}</div> }
          @if (requestError) { <div class="alert alert-danger mt-3 mb-0" role="alert">{{ requestError }}</div> }
          <h2 class="h5 mt-4 mb-2" id="biblioteci"><i class="bi bi-geo-alt text-primary"></i> Unde o găsești</h2>
          <button class="btn btn-sm btn-soft mb-2" (click)="locate()"><i class="bi bi-crosshair"></i> Sortează după distanța față de mine</button>
          <div class="list-group">
            @for (s of stocks; track s.libraryId) {
              <div class="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2">
                <div>
                  <strong>{{ s.libraryName }}</strong>
                  @if (distances[s.libraryId] !== undefined) { <span class="badge text-bg-light ms-1">{{ distances[s.libraryId].toFixed(1) }} km</span> }
                  <div class="small text-muted">{{ s.address }}, {{ s.city }}</div>
                  <div class="small"><span class="avail-dot" [class.none]="s.availableCopies === 0"></span> {{ s.availableCopies }} din {{ s.totalCopies }} disponibile</div>
                </div>
                @if (auth.user?.role === 'USER') {
                  <button class="btn btn-success btn-sm" (click)="startRequest(s)" [disabled]="requesting || s.availableCopies === 0">
                    <i class="bi bi-calendar-plus me-1"></i> Cere împrumut aici
                  </button>
                }
              </div>
            } @empty { <div class="list-group-item text-muted">Cartea nu este în stocul niciunei biblioteci momentan.</div> }
          </div>
          @if (picking) {
            <div class="card card-body mt-3">
              <div class="d-flex justify-content-between align-items-start">
                <h3 class="h6 mb-1"><i class="bi bi-calendar-check text-primary"></i> Când vrei să ridici cartea de la {{ picking.libraryName }}?</h3>
                <button type="button" class="btn-close" aria-label="Închide" (click)="picking = null"></button>
              </div>
              <p class="small text-muted">Luni–sâmbătă, 09:00–17:30, în următoarele 3 săptămâni. Bibliotecarul îți confirmă ora („te așteptăm”). Între paranteze: locuri libere.</p>
              <div class="row g-2 mb-2"><div class="col-sm-4">
                <input type="date" class="form-control" [min]="minDate" [max]="maxDate" [(ngModel)]="pickDate" (ngModelChange)="loadPickupSlots()" />
              </div></div>
              @if (pickSlots.length === 0 && pickDate) { <p class="text-muted small">Biblioteca nu e deschisă în ziua aleasă. Alege altă zi.</p> }
              <div class="mb-3">
                @for (sl of pickSlots; track sl.time) {
                  <button type="button" class="btn btn-sm me-1 mb-1" [class]="pickTime === sl.time ? 'btn-primary' : 'btn-outline-primary'"
                          [disabled]="!sl.available" (click)="pickTime = sl.time">{{ sl.time }} <span class="small opacity-75">({{ sl.free }})</span></button>
                }
              </div>
              <div><button class="btn btn-gradient" [disabled]="!pickTime || requesting" (click)="confirmRequest()">
                {{ requesting ? 'Se trimite…' : 'Trimite cererea' }}</button></div>
            </div>
          }
          <p class="text-muted small mt-3"><i class="bi bi-info-circle"></i> Cererea o aprobă bibliotecarul bibliotecii alese; cartea fizică o ridici de acolo, la ora aleasă.</p>

          <h2 class="h5 mt-4 mb-2" id="recenzii"><i class="bi bi-chat-square-heart text-primary"></i> Recenzii</h2>
          @if (rv && rv.count > 0) {
            <div class="mb-3">
              @for (n of [5, 4, 3, 2, 1]; track n) {
                <div class="d-flex align-items-center gap-2 small">
                  <span style="width:2.2rem">{{ n }} ★</span>
                  <div class="progress flex-grow-1" style="height:6px"><div class="progress-bar bg-warning" [style.width.%]="100 * rv.distribution[n - 1] / rv.count"></div></div>
                  <span class="text-muted" style="width:1.8rem">{{ rv.distribution[n - 1] }}</span>
                </div>
              }
            </div>
          }
          @if (rv?.canReview) {
            <div class="card card-body mb-3">
              <div class="fw-semibold mb-1">{{ rv?.mine ? 'Recenzia ta' : 'Spune-ne ce ai crezut despre carte' }}</div>
              <app-stars [(value)]="myRating" [editable]="true" size="1.6rem"></app-stars>
              <textarea class="form-control mt-2" rows="3" maxlength="2000" placeholder="Comentariu (opțional): ți-a plăcut finalul? personajele? ritmul?" [(ngModel)]="myComment"></textarea>
              <div class="mt-2 d-flex gap-2">
                <button class="btn btn-gradient btn-sm" (click)="saveReview()" [disabled]="!myRating || savingReview">{{ rv?.mine ? 'Actualizează' : 'Trimite recenzia' }}</button>
                @if (rv?.mine) { <button class="btn btn-outline-danger btn-sm" (click)="deleteReview()">Șterge</button> }
              </div>
              @if (reviewError) { <div class="text-danger small mt-2">{{ reviewError }}</div> }
            </div>
          } @else if (auth.user?.role === 'USER') {
            <p class="text-muted small">Poți lăsa o recenzie după ce ai împrumutat cartea.</p>
          }
          @for (r of rv?.reviews ?? []; track r.id) {
            <div class="border-bottom py-2">
              <div class="d-flex justify-content-between">
                <strong>{{ r.reviewer }}@if (r.mine) { <span class="badge text-bg-light ms-1">tu</span> }</strong>
                <span class="text-muted small">{{ r.createdAt | date: 'dd.MM.yyyy' }}</span>
              </div>
              <app-stars [value]="r.rating" size="0.95rem"></app-stars>
              @if (r.comment) { <p class="mb-0 mt-1">{{ r.comment }}</p> }
            </div>
          } @empty { <p class="text-muted">Nicio recenzie încă.</p> }
        </div>
      </div>
    } @else if (!error) {
      <div class="row mt-3 g-4"><div class="col-md-4"><div class="skeleton" style="aspect-ratio:2/3"></div></div>
        <div class="col-md-8"><div class="skeleton mb-3" style="height:32px;width:70%"></div><div class="skeleton mb-2" style="height:16px"></div><div class="skeleton" style="height:16px;width:80%"></div></div></div>
    }
  `,
})
export class BookDetailComponent implements OnInit {
  book: Book | null = null;
  error = '';
  requesting = false;
  picking: BookStock | null = null;
  pickDate = '';
  minDate = '';
  maxDate = '';
  pickSlots: Slot[] = [];
  pickTime = '';
  requestInfo = '';
  requestError = '';
  rv: BookReviews | null = null;
  myRating = 0;
  myComment = '';
  savingReview = false;
  reviewError = '';
  stocks: BookStock[] = [];
  distances: Record<number, number> = {};

  constructor(
    private route: ActivatedRoute,
    private books: BookService,
    private loans: LoanService,
    private appts: AppointmentService,
    private libs: LibraryService,
    private reading: ReadingService,
    private toasts: ToastService,
    public auth: AuthService,
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.books.get(id).subscribe({
      next: b => { this.book = b; this.reloadStock(); this.loadReviews(); },
      error: err => (this.error = errorMessage(err)),
    });
  }

  locate(): void {
    if (!navigator.geolocation) { return; }
    navigator.geolocation.getCurrentPosition(pos => {
      const { latitude, longitude } = pos.coords;
      this.distances = Object.fromEntries(this.stocks.map(s => [s.libraryId, distanceKm(latitude, longitude, s.latitude, s.longitude)]));
      this.stocks = [...this.stocks].sort((a, b) => this.distances[a.libraryId] - this.distances[b.libraryId]);
    });
  }

  private iso(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  /** Alegi biblioteca, apoi ziua si ora la care vrei sa ridici cartea. */
  startRequest(s: BookStock): void {
    this.picking = s;
    this.requestInfo = ''; this.requestError = '';
    const max = new Date();
    max.setDate(max.getDate() + 21);
    const first = new Date();
    if (first.getDay() === 0) { first.setDate(first.getDate() + 1); }
    this.minDate = this.iso(new Date());
    this.maxDate = this.iso(max);
    this.pickDate = this.iso(first);
    this.pickTime = '';
    this.loadPickupSlots();
  }

  loadPickupSlots(): void {
    if (!this.picking || !this.pickDate) { return; }
    this.pickTime = '';
    this.appts.pickupSlots(this.picking.libraryId, this.pickDate).subscribe({
      next: sl => (this.pickSlots = sl),
      error: err => { this.pickSlots = []; this.requestError = errorMessage(err); },
    });
  }

  confirmRequest(): void {
    if (!this.book || !this.picking || !this.pickTime) { return; }
    this.requesting = true; this.requestInfo = ''; this.requestError = '';
    this.loans.request(this.book.id, this.picking.libraryId, `${this.pickDate}T${this.pickTime}:00`).subscribe({
      next: () => {
        this.requesting = false;
        this.picking = null;
        this.reloadStock();
        celebrate();
        this.toasts.success('Cererea a fost trimisă!');
        this.requestInfo = 'Cererea ta a fost trimisă. O vezi în „Împrumuturile mele”; când bibliotecarul o aprobă, te așteaptă la ora aleasă.';
      },
      error: err => { this.requesting = false; this.requestError = errorMessage(err); this.loadPickupSlots(); },
    });
  }

  private loadReviews(): void {
    if (!this.book) { return; }
    this.reading.reviews(this.book.id).subscribe({
      next: r => { this.rv = r; this.myRating = r.mine?.rating ?? 0; this.myComment = r.mine?.comment ?? ''; },
      error: () => {},
    });
  }

  saveReview(): void {
    if (!this.book || !this.myRating) { return; }
    this.savingReview = true; this.reviewError = '';
    this.reading.saveReview(this.book.id, this.myRating, this.myComment).subscribe({
      next: () => { this.savingReview = false; this.toasts.success('Recenzia a fost salvată.'); this.loadReviews(); },
      error: err => { this.savingReview = false; this.reviewError = errorMessage(err); },
    });
  }

  deleteReview(): void {
    if (!this.book || !confirm('Ștergi recenzia?')) { return; }
    this.reading.deleteReview(this.book.id).subscribe({
      next: () => { this.toasts.info('Recenzia a fost ștearsă.'); this.myRating = 0; this.myComment = ''; this.loadReviews(); },
      error: err => (this.reviewError = errorMessage(err)),
    });
  }

  scrollToLibraries(): void {
    document.getElementById('biblioteci')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  downloadUrl(): string {
    return this.book ? this.reading.pdfDownloadUrl(this.book.id) : '';
  }

  private reloadStock(): void {
    if (this.book) { this.libs.ofBook(this.book.id).subscribe({ next: s => (this.stocks = s), error: () => {} }); }
  }

  cover(): string | null {
    return fileUrl(this.book?.coverImageId);
  }

}
