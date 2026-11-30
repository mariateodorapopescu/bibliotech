import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { errorMessage, fileUrl } from '../core/api';
import { AuthService } from '../core/auth.service';
import { Book, BookFilters, CalendarEvent, Recommendation, ReviewItem, Stats } from '../core/models';
import { filterBooks, noFilters } from '../core/book-filters';
import { BookFiltersComponent } from '../shared/book-filters.component';
import { BookViewsComponent } from '../shared/book-views.component';
import { ViewSwitchComponent } from '../shared/view-switch.component';
import { BookView, savedView } from '../shared/view-pref';
import { ReadingService } from '../core/reading.service';
import { RouterLink } from '@angular/router';
import { StarsComponent } from '../shared/stars.component';
import { CountUpDirective } from '../shared/count-up.directive';
import { DatePipe } from '@angular/common';
import { NotebookCoverComponent } from '../shared/notebook-cover.component';
import { NightstandComponent } from '../shared/nightstand.component';

type KpiKey = 'loans' | 'read' | 'pages' | 'ontime';
interface Kpi { key: KpiKey; label: string; num: number | null; suffix: string; icon: string; hint?: string; }

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, StarsComponent, DatePipe, CountUpDirective, NotebookCoverComponent, NightstandComponent, BookFiltersComponent, BookViewsComponent, ViewSwitchComponent],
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
      <div class="row g-3 mb-3">
        @for (k of kpis(); track k.key) {
          <div class="col-6 col-lg-3">
            <button type="button" class="card kpi h-100 w-100 text-start" [class.on]="kpiKey === k.key" [attr.aria-pressed]="kpiKey === k.key" (click)="kpiKey = k.key">
              <span class="card-body d-block">
                <span class="d-block text-muted small"><i class="bi" [class]="k.icon"></i> {{ k.label }}</span>
                <span class="d-block fs-3 fw-bold" [appCountUp]="k.num" [countSuffix]="k.suffix"></span>
                @if (k.hint) { <span class="d-block small text-muted">{{ k.hint }}</span> }
              </span>
            </button>
          </div>
        }
      </div>
      @let d = kpiDetail();
      @let sp = d.series ? spark(d.series) : null;
      <div class="kpi-detail mb-4" role="region" aria-live="polite" aria-label="Detalii despre statistica aleasă">
        @for (key of [kpiKey]; track key) {
          <div class="kpi-detail-in">
            <div class="kpi-detail-text"><strong>{{ d.title }}</strong><p class="mb-0">{{ d.text }}</p></div>
            @if (sp) {
              <svg class="spark" viewBox="0 0 360 72" role="img" [attr.aria-label]="'Evoluție pe ultimele 12 luni: ' + d.title">
                <path class="spark-area" [attr.d]="sp.area" />
                <path class="spark-line" [attr.d]="sp.line" pathLength="1" />
                <circle class="spark-dot" [attr.cx]="sp.x" [attr.cy]="sp.y" r="4.5" />
              </svg>
            } @else if (stats.returned > 0) {
              <div class="split" role="img" [attr.aria-label]="stats.returnedOnTime + ' la timp, ' + stats.returnedLate + ' cu întârziere'">
                <span class="split-ok" [style.flex-grow]="stats.returnedOnTime"></span>
                <span class="split-late" [style.flex-grow]="stats.returnedLate"></span>
              </div>
            }
          </div>
        }
      </div>

      <div class="row g-3 mb-4">
        <div class="col-lg-4 d-flex align-items-center justify-content-center">
          @if (auth.user; as u) { <app-notebook-cover [user]="u" class="enter" /> }
        </div>
        <div class="col-lg-8"><section class="card stamp-card h-100" aria-label="Filele caietului de lectură, cu ștampile"><div class="card-body">
          <div class="d-flex justify-content-between align-items-start gap-3 mb-2">
            <div>
              <span class="small text-muted">Caiet de lectură</span>
              <h2 class="h5 stamp-title mb-0">Filele caietului</h2>
            </div>
            <div class="text-end">
              <span class="stamp-pct">{{ goalPct() }}%</span>
              <div class="small text-muted">{{ stampCount() }} / {{ goal }}</div>
            </div>
          </div>
          <div class="stamp-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="goalPct()" aria-label="Progresul spre obiectivul de lectură"><span [style.width.%]="goalPct()"></span></div>
          <div class="stamp-grid">
            @for (i of slots(); track i) {
              <div class="stamp-slot">
                @if (i < stampCount()) {
                  <span class="ink-stamp" [class.brass]="i % 3 === 1" [style.--rot]="stampRot(i)" [style.--i]="i">
                    <b>Nr. {{ i + 1 }}</b>
                    @if (stampMonth(i)) { <i>{{ stampMonth(i) }}</i> }
                  </span>
                } @else {
                  <span class="stamp-num">{{ i + 1 }}</span>
                }
              </div>
            }
          </div>
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3">
            <span class="small text-muted">Fiecare carte returnată pune o ștampilă pe o filă.@if (stats.returned > goal) { Ai trecut de obiectiv cu {{ stats.returned - goal }}. }</span>
            <span class="stamp-goal" role="group" aria-label="Obiectivul de lectură">
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="setGoal(-1)" [disabled]="goal <= 1" aria-label="Scade obiectivul cu o carte"><i class="bi bi-dash" aria-hidden="true"></i></button>
              <span class="small">Obiectiv: {{ goal }} {{ goal === 1 ? 'carte' : 'cărți' }}</span>
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="setGoal(1)" [disabled]="goal >= 60" aria-label="Crește obiectivul cu o carte"><i class="bi bi-plus" aria-hidden="true"></i></button>
            </span>
          </div>
        </div></section></div>
      </div>
      <app-nightstand />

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
          @for (e of dayEvents(); track e; let i = $index) {
            <a [routerLink]="['/books', e.bookId]" class="day-event enter d-flex align-items-start gap-2 text-decoration-none text-body" [style.--i]="i">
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
        <div class="d-flex justify-content-between flex-wrap gap-2 align-items-start mb-1">
          <h2 class="h6 mb-0">Pe luni (ultimele 12)</h2>
          <div class="chart-readout" aria-live="polite">{{ monthReadout() }}</div>
        </div>
        <div class="bars" role="group" aria-label="Cărți împrumutate și citite pe ultimele 12 luni. Alege o lună pentru detalii; valorile exacte sunt și în tabelul de mai jos.">
          @for (m of stats.months; track m.month; let i = $index) {
            <button type="button" class="bar-col" [class.on]="activeMonth() === m.month" [class.pinned]="pinnedMonth === m.month" [style.--i]="i"
                    [attr.aria-pressed]="pinnedMonth === m.month" [attr.aria-label]="monthTitle(m)"
                    (mouseenter)="hoverMonth = m.month" (mouseleave)="hoverMonth = null" (focus)="hoverMonth = m.month" (blur)="hoverMonth = null" (click)="pinMonth(m.month)">
              <span class="bar-tip" aria-hidden="true"><b>{{ monthLabel(m.month) }} {{ m.month.substring(0, 4) }}</b>{{ m.borrowed }} împrumutate, {{ m.read }} citite, {{ m.pages }} pagini</span>
              <span class="bar-pair" aria-hidden="true">
                <span class="bar bar-b" [style.height.px]="bar(m.borrowed, maxBorrowed(), 130)"></span>
                <span class="bar bar-r" [style.height.px]="bar(m.read, maxBorrowed(), 130)"></span>
              </span>
              <span class="bar-label" aria-hidden="true">{{ monthLabel(m.month) }}</span>
            </button>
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
          <div class="genre-list" [class.has-focus]="genreFocus !== null">
            @for (g of stats.genres; track g.category; let i = $index) {
              <button type="button" class="genre-row" [class.on]="genreFocus === g.category" [attr.aria-pressed]="genreFocus === g.category" (click)="toggleGenre(g.category)">
                <span class="d-flex justify-content-between align-items-baseline gap-2 small">
                  <span class="genre-name">{{ g.category }}</span>
                  <span class="text-muted">{{ g.loans }} {{ g.loans === 1 ? 'carte' : 'cărți' }}@if (g.avgRating) { , {{ g.avgRating }} ★ }</span>
                </span>
                <span class="progress genre-track"><span class="progress-bar genre-bar" [style.width.%]="100 * g.loans / stats.genres[0].loans" [style.--i]="i"></span></span>
                <span class="genre-share">{{ share(g.loans) }}% din cărțile tale</span>
              </button>
            } @empty { <p class="text-muted mb-0">Încă nu ai împrumutat nicio carte.</p> }
          </div>
        </div></div></div>

        <div class="col-lg-6"><div class="card h-100"><div class="card-body">
          <h2 class="h6">Respectarea termenelor</h2>
          @if (stats.returned > 0) {
            <div class="ring-wrap" [class.f-ok]="ringFocus === 'ok'" [class.f-late]="ringFocus === 'late'">
              <div class="ring">
                <svg class="ring-svg" viewBox="0 0 100 100" aria-hidden="true">
                  <circle class="ring-bg" cx="50" cy="50" r="42" />
                  @if (stats.returnedLate > 0) { <circle class="ring-late" cx="50" cy="50" r="42" /> }
                  @if (stats.returnedOnTime > 0) { <circle class="ring-ok" cx="50" cy="50" r="42" [attr.stroke-dasharray]="ringArc() + ' 263.9'" /> }
                </svg>
                <div class="ring-center" aria-hidden="true">
                  @switch (ringFocus) {
                    @case ('ok') { <span class="ring-num" [appCountUp]="stats.returnedOnTime"></span><small>la timp</small> }
                    @case ('late') { <span class="ring-num" [appCountUp]="stats.returnedLate"></span><small>cu întârziere</small> }
                    @default { <span class="ring-num" [appCountUp]="stats.onTimePercent" countSuffix="%"></span><small>la timp</small> }
                  }
                </div>
              </div>
              <div class="ring-legend">
                <button type="button" class="ring-key" (mouseenter)="ringFocus = 'ok'" (mouseleave)="ringFocus = null" (focus)="ringFocus = 'ok'" (blur)="ringFocus = null" (click)="ringFocus = 'ok'">
                  <i class="bi bi-check-circle text-success"></i> {{ stats.returnedOnTime }} returnate la timp</button>
                <button type="button" class="ring-key" (mouseenter)="ringFocus = 'late'" (mouseleave)="ringFocus = null" (focus)="ringFocus = 'late'" (blur)="ringFocus = null" (click)="ringFocus = 'late'">
                  <i class="bi bi-exclamation-circle text-danger"></i> {{ stats.returnedLate }} cu întârziere</button>
                @if (stats.avgLoanDays) { <div class="text-muted small mt-1">Un împrumut durează în medie {{ stats.avgLoanDays }} zile.</div> }
              </div>
            </div>
          } @else { <p class="text-muted mb-0">Statisticile apar după prima carte returnată.</p> }
        </div></div></div>
      </div>

      <div class="card mb-4 border-primary-subtle"><div class="card-body">
        <h2 class="h6"><i class="bi bi-emoji-smile text-primary"></i> Ce spun recenziile tale</h2>
        @for (line of stats.sentiment.insights; track line) { <p class="mb-1">{{ line }}</p> }
        @if (stats.sentiment.reviewCount > 0) {
          <div class="sent-bar mt-2" role="img" [attr.aria-label]="stats.sentiment.positive + ' pozitive, ' + stats.sentiment.neutral + ' neutre, ' + stats.sentiment.negative + ' negative'">
            <span class="sent-pos" [style.flex-grow]="stats.sentiment.positive" [title]="stats.sentiment.positive + ' pozitive'"></span>
            <span class="sent-neu" [style.flex-grow]="stats.sentiment.neutral" [title]="stats.sentiment.neutral + ' neutre'"></span>
            <span class="sent-neg" [style.flex-grow]="stats.sentiment.negative" [title]="stats.sentiment.negative + ' negative'"></span>
          </div>
          <div class="d-flex gap-2 mt-2 small">
            <span class="badge text-bg-success">{{ stats.sentiment.positive }} pozitive</span>
            <span class="badge text-bg-secondary">{{ stats.sentiment.neutral }} neutre</span>
            <span class="badge text-bg-danger">{{ stats.sentiment.negative }} negative</span>
            @if (stats.sentiment.avgRating) { <span class="badge text-bg-warning">medie {{ stats.sentiment.avgRating }} ★</span> }
          </div>
        }
      </div></div>
    }

    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
      <h2 class="h5 mb-0"><i class="bi bi-stars text-primary" aria-hidden="true"></i> Recomandate pentru tine</h2>
      @if (recs.length > 0) { <app-view-switch [view]="recView" [only]="recViews" [persist]="false" (viewChange)="recView = $event" /> }
    </div>
    @if (recs.length > 0) {
      <app-book-filters [filters]="recFilters" [total]="recShown.length" idPrefix="rec" (filtersChange)="onRecFilters($event)" />
      @if (recShown.length > 0) {
        <app-book-views class="d-block mb-4" [books]="recShown" [view]="recView" [reasons]="recReasons" />
      } @else {
        <p class="text-muted mb-4">Nicio recomandare nu se potrivește filtrelor. <button type="button" class="btn btn-link p-0 align-baseline" (click)="onRecFilters(noFilters())">Șterge filtrele</button></p>
      }
    } @else {
      <p class="text-muted mb-4">Nu avem încă recomandări. Împrumută și evaluează câteva cărți!</p>
    }

    <h2 class="h5 mb-3"><i class="bi bi-chat-square-heart text-primary"></i> Recenziile mele</h2>
    @for (r of reviews; track r.id; let i = $index) {
      <div class="card review-card card-lift enter mb-2" [style.--i]="i"><div class="card-body py-2">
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
  /** Raftul 3D e strict pentru catalog; recomandatele au doar grila si galeria. */
  readonly recViews: BookView[] = ['grid', 'gallery'];
  recView: BookView = savedView() === 'rack' ? 'gallery' : savedView();
  recFilters: BookFilters = noFilters();
  recShown: Book[] = [];
  recReasons: Record<number, string> = {};
  readonly noFilters = noFilters;
  reviews: ReviewItem[] = [];
  error = '';
  weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  calMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  events: CalendarEvent[] = [];
  selectedDay: number | null = new Date().getDate();
  kpiKey: KpiKey = 'loans';
  hoverMonth: string | null = null;
  pinnedMonth: string | null = null;
  ringFocus: 'ok' | 'late' | null = null;
  genreFocus: string | null = null;
  private static readonly MONTHS = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  constructor(public auth: AuthService, private reading: ReadingService) {}

  ngOnInit(): void {
    this.loadCalendar();
    this.reading.stats().subscribe({ next: s => (this.stats = s), error: e => (this.error = errorMessage(e)) });
    this.reading.recommendations().subscribe({ next: r => { this.recs = r; this.recalcRecs(); }, error: () => {} });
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

  kpis(): Kpi[] {
    const s = this.stats!;
    return [
      { key: 'loans', label: 'Cărți împrumutate', num: s.totalLoans, suffix: '', icon: 'bi-book', hint: `${s.active} active acum` },
      { key: 'read', label: 'Cărți citite', num: s.returned, suffix: '', icon: 'bi-check2-circle', hint: 'returnate' },
      { key: 'pages', label: 'Pagini citite', num: s.totalPagesRead, suffix: '', icon: 'bi-file-text' },
      { key: 'ontime', label: 'Returnate la timp', num: s.onTimePercent, suffix: '%', icon: 'bi-clock-history',
        hint: s.overdueNow ? `${s.overdueNow} în întârziere acum` : undefined },
    ];
  }

  /** Textul si seria lunara afisate sub cardurile de statistici, in functie de cardul apasat. */
  kpiDetail(): { title: string; text: string; series: number[] | null } {
    const s = this.stats!;
    const peak = (values: number[]): string => {
      const max = Math.max(0, ...values);
      if (max === 0) { return ''; }
      const m = s.months[values.indexOf(max)];
      return ` Cea mai bogată lună: ${this.monthLabel(m.month)} ${m.month.substring(0, 4)} (${max}).`;
    };
    switch (this.kpiKey) {
      case 'read': {
        const v = s.months.map(m => m.read);
        return { title: 'Cărți citite pe luni', series: v, text: `${s.returned} ${s.returned === 1 ? 'carte returnată' : 'cărți returnate'} până acum.` + peak(v) };
      }
      case 'pages': {
        const v = s.months.map(m => m.pages);
        return { title: 'Pagini citite pe luni', series: v, text: `${s.totalPagesRead} pagini citite în total.` + peak(v) };
      }
      case 'ontime':
        return {
          title: 'Respectarea termenelor', series: null,
          text: s.returned > 0
            ? `${s.returnedOnTime} din ${s.returned} cărți au fost returnate la timp.` + (s.avgLoanDays ? ` Un împrumut durează în medie ${s.avgLoanDays} zile.` : '')
            : 'Statisticile apar după prima carte returnată.',
        };
      default: {
        const v = s.months.map(m => m.borrowed);
        return { title: 'Împrumuturi pe luni', series: v, text: `${s.totalLoans} împrumuturi în total, ${s.active} active acum.` + (s.overdueNow ? ` ${s.overdueNow} în întârziere.` : '') + peak(v) };
      }
    }
  }

  /** Curba (si aria de sub ea) pentru seria lunara, intr-un viewBox de 360x72. */
  spark(values: number[]): { line: string; area: string; x: number; y: number } {
    const w = 360, h = 72, pad = 6;
    const max = Math.max(1, ...values);
    const step = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;
    const pts = values.map((v, i): [number, number] => [pad + i * step, h - pad - (v / max) * (h - pad * 2)]);
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const last = pts[pts.length - 1] ?? [pad, h - pad];
    return { line, area: `${line} L${last[0].toFixed(1)} ${h} L${pad} ${h} Z`, x: last[0], y: last[1] };
  }

  activeMonth(): string | null {
    return this.hoverMonth ?? this.pinnedMonth;
  }

  pinMonth(month: string): void {
    this.pinnedMonth = this.pinnedMonth === month ? null : month;
  }

  monthReadout(): string {
    const key = this.activeMonth();
    const m = key ? this.stats!.months.find(x => x.month === key) : undefined;
    return m ? this.monthTitle(m) : 'Treci peste o lună sau apasă pe ea ca s-o fixezi.';
  }

  toggleGenre(category: string): void {
    this.genreFocus = this.genreFocus === category ? null : category;
  }

  share(loans: number): number {
    const total = this.stats!.genres.reduce((sum, g) => sum + g.loans, 0);
    return total ? Math.round((100 * loans) / total) : 0;
  }

  /** Lungimea arcului verde din inel (circumferinta = 2 * pi * 42 = 263.9). */
  ringArc(): string {
    return (((this.stats?.onTimePercent ?? 0) / 100) * 263.9).toFixed(1);
  }

  maxBorrowed(): number {
    return Math.max(1, ...this.stats!.months.map(m => Math.max(m.borrowed, m.read)));
  }

  bar(v: number, max: number, height: number): number {
    return v === 0 ? 2 : Math.max(6, Math.round((v / max) * height));
  }

  onRecFilters(f: BookFilters): void {
    this.recFilters = f;
    this.recalcRecs();
  }

  /** Recomandarile vin putine, deci filtrele si sortarea se aplica in browser, cu aceleasi reguli ca pe server. */
  private recalcRecs(): void {
    this.recReasons = Object.fromEntries(this.recs.map(r => [r.book.id, r.reason]));
    this.recShown = filterBooks(this.recs.map(r => r.book), this.recFilters);
  }

  goal = DashboardComponent.savedGoal();

  private static savedGoal(): number {
    try {
      const n = Number(localStorage.getItem('bt-goal'));
      return Number.isInteger(n) && n >= 1 && n <= 60 ? n : 12;
    } catch { return 12; }
  }

  setGoal(delta: number): void {
    this.goal = Math.min(60, Math.max(1, this.goal + delta));
    try { localStorage.setItem('bt-goal', String(this.goal)); } catch { /* modul privat */ }
  }

  slots(): number[] { return Array.from({ length: this.goal }, (_, i) => i); }
  stampCount(): number { return Math.min(this.stats?.returned ?? 0, this.goal); }
  goalPct(): number { return Math.min(100, Math.round((100 * (this.stats?.returned ?? 0)) / this.goal)); }
  stampRot(i: number): string { return ((i * 37) % 9) - 4 + 'deg'; }

  /** Luna in care a fost returnata a i-a carte; cele mai vechi de 12 luni nu au luna cunoscuta. */
  stampMonth(i: number): string {
    const s = this.stats!;
    const labels: string[] = [];
    for (const m of s.months) { for (let k = 0; k < m.read; k++) { labels.push(this.monthLabel(m.month)); } }
    const idx = i - Math.max(0, s.returned - labels.length);
    return idx >= 0 ? (labels[idx] ?? '') : '';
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
