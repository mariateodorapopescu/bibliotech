import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { errorMessage, fileUrl } from '../core/api';
import { AuthService } from '../core/auth.service';
import { CalendarEvent, Recommendation, ReviewItem, Stats } from '../core/models';
import { ReadingService } from '../core/reading.service';
import { RouterLink } from '@angular/router';
import { StarsComponent } from '../shared/stars.component';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, StarsComponent, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h1 class="h3 mb-1"><i class="bi bi-speedometer2 text-primary"></i> Dashboard-ul meu de lectură</h1>
    <p class="text-muted">Salut, {{ auth.user?.firstName }}! Iată cum arată anul tău în cărți.</p>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

    @if (!stats && !error) {
      <div class="row g-3 mb-4" aria-busy="true" aria-label="Se încarcă statisticile">
        @for (i of [1,2,3,4]; track i) { <div class="col-6 col-lg-3"><div class="card card-body"><div class="skeleton skeleton-line short"></div><div class="skeleton skeleton-line"></div></div></div> }
      </div>
    }
    @if (stats) {
      <div class="row g-3 mb-4">
        @for (k of kpis(); track k.label) {
          <div class="col-6 col-lg-3">
            <div class="card h-100"><div class="card-body">
              <div class="text-muted small"><i class="bi" [class]="k.icon"></i> {{ k.label }}</div>
              <div class="fs-3 fw-bold">{{ k.value }}</div>
              @if (k.hint) { <div class="small text-muted">{{ k.hint }}</div> }
            </div></div>
          </div>
        }
      </div>

      <div class="row g-3 mb-4">
        <div class="col-lg-7"><div class="card h-100"><div class="card-body">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <button class="btn btn-sm btn-outline-secondary" (click)="shiftMonth(-1)" aria-label="Luna anterioară"><i class="bi bi-chevron-left"></i></button>
            <h2 class="h6 mb-0"><i class="bi bi-calendar3 text-primary"></i> {{ monthName() }}</h2>
            <button class="btn btn-sm btn-outline-secondary" (click)="shiftMonth(1)" aria-label="Luna următoare"><i class="bi bi-chevron-right"></i></button>
          </div>
          <div class="cal-grid text-center small text-muted mb-1">
            @for (d of weekdays; track d) { <div>{{ d }}</div> }
          </div>
          <div class="cal-grid">
            @for (c of cells(); track $index) {
              @if (c === null) { <div></div> } @else {
                <button type="button" class="cal-day" [class.today]="isToday(c)" [class.selected]="c === selectedDay" (click)="selectedDay = c">
                  {{ c }}
                  <span class="cal-dots">
                    @for (t of dotTypes(c); track t) { <i class="cal-dot" [style.background]="dotColor(t)"></i> }
                  </span>
                </button>
              }
            }
          </div>
          <div class="small mt-2 d-flex flex-wrap gap-3">
            <span><i class="cal-dot" style="background:var(--bt-primary)"></i> împrumutată</span>
            <span><i class="cal-dot" style="background:#f59e0b"></i> termen</span>
            <span><i class="cal-dot" style="background:#10b981"></i> returnată</span>
            <span><i class="cal-dot" style="background:#ec4899"></i> ai citit</span>
          </div>
        </div></div></div>
        <div class="col-lg-5"><div class="card h-100"><div class="card-body">
          <h2 class="h6">{{ selectedDay ? selectedDay + ' ' + monthName() : 'Alege o zi' }}</h2>
          @for (e of dayEvents(); track $index) {
            <a [routerLink]="['/books', e.bookId]" class="d-flex align-items-start gap-2 text-decoration-none text-body border-bottom py-2">
              <i class="cal-dot mt-2" [style.background]="dotColor(e.type)"></i>
              <div>
                <div class="fw-semibold">{{ e.bookTitle }}</div>
                <div class="small text-muted">{{ eventText(e) }}</div>
              </div>
            </a>
          } @empty { <p class="text-muted mb-0">Nimic în această zi.</p> }
        </div></div></div>
      </div>

      <div class="card mb-4"><div class="card-body">
        <h2 class="h6">Pe luni (ultimele 12)</h2>
        <div class="d-flex align-items-end gap-1" style="height:170px" role="img" aria-label="Grafic cu cărți împrumutate și citite pe ultimele 12 luni; valorile exacte sunt în tabelul de mai jos">
          @for (m of stats.months; track m.month) {
            <div class="flex-fill text-center" [title]="monthTitle(m)">
              <div class="d-flex align-items-end justify-content-center gap-1" style="height:130px">
                <div class="rounded-top" style="width:35%;background:var(--bt-primary)" [style.height.px]="bar(m.borrowed, maxBorrowed(), 130)"></div>
                <div class="rounded-top" style="width:35%;background:#10b981" [style.height.px]="bar(m.read, maxBorrowed(), 130)"></div>
              </div>
              <div class="small text-muted mt-1" style="font-size:.75rem">{{ monthLabel(m.month) }}</div>
            </div>
          }
        </div>
        <div class="small mt-2"><span class="badge" style="background:var(--bt-primary)">împrumutate</span> <span class="badge ms-1" style="background:#10b981">citite (returnate)</span></div>
        <div class="table-responsive mt-3">
          <table class="table table-sm mb-0">
            <thead><tr><th>Luna</th><th>Cărți citite</th><th>Pagini citite</th></tr></thead>
            <tbody>
              @for (m of recentMonths(); track m.month) {
                <tr><td>{{ monthLabel(m.month) }} {{ m.month.substring(0, 4) }}</td><td>{{ m.read }}</td><td>{{ m.pages }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div></div>

      <div class="row g-3 mb-4">
        <div class="col-lg-6"><div class="card h-100"><div class="card-body">
          <h2 class="h6">Genurile tale</h2>
          @for (g of stats.genres; track g.category) {
            <div class="mb-2">
              <div class="d-flex justify-content-between small">
                <span>{{ g.category }}</span>
                <span class="text-muted">{{ g.loans }} {{ g.loans === 1 ? 'carte' : 'cărți' }}@if (g.avgRating) { · {{ g.avgRating }} ★ }</span>
              </div>
              <div class="progress" style="height:8px"><div class="progress-bar" [style.width.%]="100 * g.loans / stats.genres[0].loans"></div></div>
            </div>
          } @empty { <p class="text-muted mb-0">Încă nu ai împrumutat nicio carte.</p> }
        </div></div></div>

        <div class="col-lg-6"><div class="card h-100"><div class="card-body">
          <h2 class="h6">Respectarea termenelor</h2>
          @if (stats.returned > 0) {
            <div class="d-flex align-items-center gap-3">
              <div class="rounded-circle d-flex align-items-center justify-content-center fw-bold"
                   style="width:96px;height:96px"
                   [style.background]="'conic-gradient(#10b981 ' + (stats.onTimePercent ?? 0) * 3.6 + 'deg, #ef4444 0)'">
                <div class="rounded-circle d-flex align-items-center justify-content-center bg-body" style="width:72px;height:72px">{{ stats.onTimePercent }}%</div>
              </div>
              <div>
                <div><i class="bi bi-check-circle text-success"></i> {{ stats.returnedOnTime }} returnate la timp</div>
                <div><i class="bi bi-exclamation-circle text-danger"></i> {{ stats.returnedLate }} cu întârziere</div>
                <div class="text-muted small mt-1">Un împrumut durează în medie {{ stats.avgLoanDays }} zile.</div>
              </div>
            </div>
          } @else { <p class="text-muted mb-0">Statisticile apar după prima carte returnată.</p> }
        </div></div></div>
      </div>

      <div class="card mb-4 border-primary-subtle"><div class="card-body">
        <h2 class="h6"><i class="bi bi-emoji-smile text-primary"></i> Ce spun recenziile tale</h2>
        @for (line of stats.sentiment.insights; track line) { <p class="mb-1">{{ line }}</p> }
        @if (stats.sentiment.reviewCount > 0) {
          <div class="d-flex gap-2 mt-2 small">
            <span class="badge text-bg-success">{{ stats.sentiment.positive }} pozitive</span>
            <span class="badge text-bg-secondary">{{ stats.sentiment.neutral }} neutre</span>
            <span class="badge text-bg-danger">{{ stats.sentiment.negative }} negative</span>
            @if (stats.sentiment.avgRating) { <span class="badge text-bg-warning">medie {{ stats.sentiment.avgRating }} ★</span> }
          </div>
        }
      </div></div>
    }

    <h2 class="h5 mb-3"><i class="bi bi-stars text-primary"></i> Recomandate pentru tine</h2>
    <div class="row g-3 mb-4">
      @for (r of recs; track r.book.id) {
        <div class="col-6 col-md-4 col-lg-2">
          <a [routerLink]="['/books', r.book.id]" class="text-decoration-none">
            <div class="card h-100">
              @if (cover(r.book.thumbnailId ?? r.book.coverImageId)) {
                <img [src]="cover(r.book.thumbnailId ?? r.book.coverImageId)" class="card-img-top" [alt]="r.book.title" style="aspect-ratio:2/3;object-fit:cover" />
              } @else {
                <div class="book-cover book-cover-empty d-flex align-items-center justify-content-center" style="aspect-ratio:2/3"><i class="bi bi-journal-bookmark"></i></div>
              }
              <div class="card-body p-2">
                <div class="small fw-semibold text-body">{{ r.book.title }}</div>
                <div class="text-muted" style="font-size:.75rem">{{ r.reason }}</div>
              </div>
            </div>
          </a>
        </div>
      } @empty { <p class="text-muted">Nu avem încă recomandări. Împrumută și evaluează câteva cărți!</p> }
    </div>

    <h2 class="h5 mb-3"><i class="bi bi-chat-square-heart text-primary"></i> Recenziile mele</h2>
    @for (r of reviews; track r.id) {
      <div class="card mb-2"><div class="card-body py-2">
        <div class="d-flex justify-content-between flex-wrap">
          <a [routerLink]="['/books', r.bookId]" class="fw-semibold text-decoration-none">{{ r.bookTitle }}</a>
          <span class="text-muted small">{{ r.updatedAt | date: 'dd.MM.yyyy' }}</span>
        </div>
        <app-stars [value]="r.rating" size="0.95rem"></app-stars>
        @if (r.sentimentLabel) {
          <span class="badge ms-2" [class]="r.sentimentLabel === 'POSITIVE' ? 'text-bg-success' : r.sentimentLabel === 'NEGATIVE' ? 'text-bg-danger' : 'text-bg-secondary'">
            {{ r.sentimentLabel === 'POSITIVE' ? 'pozitivă' : r.sentimentLabel === 'NEGATIVE' ? 'negativă' : 'neutră' }}</span>
        }
        @if (r.comment) { <p class="mb-0 mt-1">{{ r.comment }}</p> }
      </div></div>
    } @empty { <p class="text-muted">Nu ai lăsat încă nicio recenzie. Deschide o carte împrumutată și evalueaz-o.</p> }
  `,
})
export class DashboardComponent implements OnInit {
  stats: Stats | null = null;
  recs: Recommendation[] = [];
  reviews: ReviewItem[] = [];
  error = '';
  weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  calMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  events: CalendarEvent[] = [];
  selectedDay: number | null = new Date().getDate();
  private static readonly MONTHS = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  constructor(public auth: AuthService, private reading: ReadingService) {}

  ngOnInit(): void {
    this.loadCalendar();
    this.reading.stats().subscribe({ next: s => (this.stats = s), error: e => (this.error = errorMessage(e)) });
    this.reading.recommendations().subscribe({ next: r => (this.recs = r), error: () => {} });
    this.reading.myReviews().subscribe({ next: r => (this.reviews = r), error: () => {} });
  }

  private ym(): string {
    return `${this.calMonth.getFullYear()}-${String(this.calMonth.getMonth() + 1).padStart(2, '0')}`;
  }

  loadCalendar(): void {
    this.reading.calendar(this.ym()).subscribe({ next: e => (this.events = e), error: () => (this.events = []) });
  }

  shiftMonth(d: number): void {
    this.calMonth = new Date(this.calMonth.getFullYear(), this.calMonth.getMonth() + d, 1);
    this.selectedDay = null;
    this.events = [];
    this.loadCalendar();
  }

  monthName(): string {
    const names = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
    return `${names[this.calMonth.getMonth()]} ${this.calMonth.getFullYear()}`;
  }

  /** Celulele lunii: null pentru golurile de la inceput (saptamana incepe luni), apoi zilele 1..n. */
  cells(): (number | null)[] {
    const first = (this.calMonth.getDay() + 6) % 7;
    const days = new Date(this.calMonth.getFullYear(), this.calMonth.getMonth() + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  }

  isToday(day: number): boolean {
    const t = new Date();
    return t.getFullYear() === this.calMonth.getFullYear() && t.getMonth() === this.calMonth.getMonth() && t.getDate() === day;
  }

  private eventsOf(day: number): CalendarEvent[] {
    const key = `${this.ym()}-${String(day).padStart(2, '0')}`;
    return this.events.filter(e => e.date === key);
  }

  dotTypes(day: number): string[] {
    return [...new Set(this.eventsOf(day).map(e => e.type))];
  }

  dayEvents(): CalendarEvent[] {
    return this.selectedDay ? this.eventsOf(this.selectedDay) : [];
  }

  dotColor(t: string): string {
    return { LOAN: 'var(--bt-primary)', DUE: '#f59e0b', RETURN: '#10b981', READ: '#ec4899', APPOINTMENT: '#8b5cf6' }[t] ?? '#999';
  }

  eventText(e: CalendarEvent): string {
    switch (e.type) {
      case 'LOAN': return 'Ai împrumutat cartea' + (e.pages ? ` (${e.pages} pagini)` : '');
      case 'DUE': return 'Termen de returnare';
      case 'APPOINTMENT': return 'Programare pentru returnare la bibliotecă';
      case 'RETURN': return 'Ai returnat cartea' + (e.pages ? ` · ${e.pages} pagini citite` : '');
      default: return `Ai citit online până la pagina ${e.pages}`;
    }
  }

  cover(id: string | null | undefined): string | null {
    return fileUrl(id);
  }

  kpis(): { label: string; value: string | number; icon: string; hint?: string }[] {
    const s = this.stats!;
    return [
      { label: 'Cărți împrumutate', value: s.totalLoans, icon: 'bi-book', hint: `${s.active} active acum` },
      { label: 'Cărți citite', value: s.returned, icon: 'bi-check2-circle', hint: 'returnate' },
      { label: 'Pagini citite', value: s.totalPagesRead, icon: 'bi-file-text' },
      { label: 'Returnate la timp', value: s.onTimePercent === null ? '—' : s.onTimePercent + '%', icon: 'bi-clock-history',
        hint: s.overdueNow ? `${s.overdueNow} în întârziere acum` : undefined },
    ];
  }

  maxBorrowed(): number {
    return Math.max(1, ...this.stats!.months.map(m => Math.max(m.borrowed, m.read)));
  }

  bar(v: number, max: number, height: number): number {
    return v === 0 ? 2 : Math.max(6, Math.round((v / max) * height));
  }

  monthLabel(m: string): string {
    return DashboardComponent.MONTHS[Number(m.substring(5, 7)) - 1];
  }

  monthTitle(m: { month: string; borrowed: number; read: number; pages: number }): string {
    return `${this.monthLabel(m.month)} ${m.month.substring(0, 4)}: ${m.borrowed} împrumutate, ${m.read} citite, ${m.pages} pagini`;
  }

  recentMonths() {
    return [...this.stats!.months].reverse().slice(0, 6);
  }
}
