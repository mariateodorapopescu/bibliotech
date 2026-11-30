import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy } from '@angular/core';
import { errorMessage } from '../core/api';
import { Library } from '../core/models';
import { AuthService } from '../core/auth.service';
import { RouteResult, roadRoute } from '../core/geocode';
import { LibraryService, distanceKm } from '../core/library.service';

declare const L: any;

interface Row extends Library { km: number | null; }

@Component({
  selector: 'app-libraries',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h1 class="h3 mb-1"><i class="bi bi-geo-alt text-primary"></i> Rețeaua de biblioteci</h1>
        <p class="text-muted mb-0">Găsește biblioteca BiblioTech cea mai apropiată de tine. Dacă ai o adresă în profil, o folosim automat.</p>
      </div>
      <button class="btn btn-gradient" (click)="locate()" [disabled]="locating">
        <i class="bi bi-crosshair me-1"></i> {{ locating ? 'Se caută…' : 'Folosește locația mea' }}
      </button>
    </div>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }
    @if (info) { <div class="alert alert-info" role="status">{{ info }}</div> }
    @if (nearest) {
      <div class="alert alert-success d-flex align-items-center gap-2 enter" role="status">
        <i class="bi bi-pin-map-fill fs-4"></i>
        <div><strong>Cea mai apropiată: {{ nearest.name }}</strong> — la {{ nearest.km?.toFixed(1) }} km în linie dreaptă ({{ nearest.address }}, {{ nearest.city }}).
          @if (route) { <div><i class="bi bi-signpost-split"></i> Pe drum: <strong>{{ route.km }} km</strong>, aproximativ <strong>{{ route.minutes }} min</strong> cu mașina.</div> }
          @else if (routing) { <div class="small">Calculez traseul…</div> }
          <div class="small text-muted">{{ originLabel }}</div></div>
      </div>
    }
    <div class="row g-3">
      <div class="col-lg-8"><div id="lib-map" class="lib-map rounded-4 border" style="height:460px"></div></div>
      <div class="col-lg-4">
        <div class="list-group lib-list" style="max-height:460px;overflow:auto">
          @for (l of rows; track l.id; let i = $index) {
            <button type="button" class="list-group-item list-group-item-action lib-item enter" [style.--i]="i"
                    [class.active]="nearest?.id === l.id" [class.picked]="picked?.id === l.id" [attr.aria-pressed]="picked?.id === l.id" (click)="focus(l)">
              <span class="lib-pin" aria-hidden="true"><i class="bi bi-geo-alt-fill"></i></span>
              <span class="lib-main">
                <span class="d-flex justify-content-between align-items-start gap-2"><strong>{{ l.name }}</strong>
                  @if (l.km !== null) { <span class="lib-km">{{ l.km.toFixed(1) }} km</span> }</span>
                <span class="d-block small">{{ l.address }}, {{ l.city }}</span>
                @if (l.openingHours) { <span class="d-block small opacity-75"><i class="bi bi-clock"></i> {{ l.openingHours }}</span> }
                @if (l.phone) { <span class="d-block small opacity-75"><i class="bi bi-telephone"></i> {{ l.phone }}</span> }
              </span>
            </button>
          }
        </div>
      </div>
    </div>
  `,
})
export class LibrariesComponent implements AfterViewInit, OnDestroy {
  rows: Row[] = [];
  nearest: Row | null = null;
  picked: Row | null = null;
  private popupTimer: ReturnType<typeof setTimeout> | undefined;
  error = '';
  info = '';
  locating = false;
  private map: any;
  private markers = new Map<number, any>();
  private me: any;
  private routeLine: any;
  route: RouteResult | null = null;
  routing = false;
  originLabel = '';

  constructor(private libs: LibraryService, private auth: AuthService, private cdr: ChangeDetectorRef) {}

  ngAfterViewInit(): void {
    this.map = L.map('lib-map').setView([45.9, 24.9], 6);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, attribution: '&copy; OpenStreetMap',
    }).addTo(this.map);
    this.libs.list().subscribe({
      next: ls => {
        this.rows = ls.map(l => ({ ...l, km: null }));
        const icon = L.divIcon({ className: 'bt-pin', html: '<i class="bi bi-geo-alt-fill"></i>', iconSize: [28, 32], iconAnchor: [14, 32] });
        for (const l of this.rows) {
          const mk = L.marker([l.latitude, l.longitude], { icon }).addTo(this.map)
            .bindPopup(`<strong>${this.esc(l.name)}</strong><br>${this.esc(l.address)}, ${this.esc(l.city)}`);
          mk.on('click', () => { this.pick(l); this.cdr.detectChanges(); });
          this.markers.set(l.id, mk);
        }
        setTimeout(() => this.map.invalidateSize(), 100);
        const u = this.auth.user;
        if (u?.latitude != null && u.longitude != null) {
          this.useOrigin(u.latitude, u.longitude, `Plecând de la adresa din profil: ${u.address ?? ''}`);
        }
      },
      error: err => (this.error = errorMessage(err)),
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.popupTimer);
    this.map?.remove();
  }

  focus(l: Row): void {
    this.pick(l);
    const marker = this.markers.get(l.id);
    clearTimeout(this.popupTimer);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.map.setView([l.latitude, l.longitude], 13);
      marker?.openPopup();
      return;
    }
    this.map.flyTo([l.latitude, l.longitude], 13, { duration: 1.1 });
    this.popupTimer = setTimeout(() => marker?.openPopup(), 1250);
  }

  /** Marcheaza biblioteca aleasa: clasa "active" porneste saltul si unda de pe pin (vezi styles.css). */
  private pick(l: Row): void {
    this.picked = l;
    this.markers.forEach(m => m.getElement()?.classList.remove('active'));
    this.markers.get(l.id)?.getElement()?.classList.add('active');
  }

  locate(): void {
    this.error = ''; this.info = '';
    if (!navigator.geolocation) { this.error = 'Browserul tău nu oferă locația.'; return; }
    this.locating = true;
    navigator.geolocation.getCurrentPosition(
      pos => {
        this.locating = false;
        this.useOrigin(pos.coords.latitude, pos.coords.longitude, 'Plecând de la locația ta curentă.');
      },
      () => { this.locating = false; this.info = 'Nu am putut afla locația (permisiune refuzată). Poți alege biblioteca din listă.'; },
      { timeout: 10000 },
    );
  }

  /** Alege biblioteca cea mai apropiata de un punct, o marcheaza pe harta si deseneaza traseul rutier pana la ea. */
  private useOrigin(latitude: number, longitude: number, label: string): void {
    this.rows = this.rows
      .map(r => ({ ...r, km: distanceKm(latitude, longitude, r.latitude, r.longitude) }))
      .sort((a, b) => (a.km ?? 0) - (b.km ?? 0));
    this.nearest = this.rows[0] ?? null;
    this.originLabel = label;
    this.route = null;
    this.routeLine?.remove();
    this.me?.remove();
    this.me = L.circleMarker([latitude, longitude], { radius: 8, color: '#10b981', fillOpacity: 0.9 }).addTo(this.map).bindPopup('Punctul tău de plecare');
    const target = this.nearest;
    if (!target) { return; }
    this.map.fitBounds([[latitude, longitude], [target.latitude, target.longitude]], { padding: [60, 60] });
    this.routing = true;
    roadRoute(latitude, longitude, target.latitude, target.longitude).then(r => {
      this.routing = false;
      if (r && this.nearest?.id === target.id) {
        this.route = r;
        this.routeLine = L.polyline(r.path, { color: '#e11d8f', weight: 5, opacity: 0.8 }).addTo(this.map);
        this.map.fitBounds(this.routeLine.getBounds(), { padding: [40, 40] });
      }
      this.cdr.detectChanges();
    });
  }

  private esc(s: string): string {
    return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
  }
}
