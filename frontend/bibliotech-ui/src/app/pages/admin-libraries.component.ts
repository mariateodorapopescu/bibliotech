import { FormGuardDirective } from '../shared/form-guard.directive';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { errorMessage } from '../core/api';
import { AdminUser, Library, LibraryForm, NewLibrarian } from '../core/models';
import { LibraryService } from '../core/library.service';
import { ToastService } from '../core/toast.service';
import { isStrong } from '../core/password-policy';
import { FormsModule } from '@angular/forms';
import { PasswordStrengthComponent } from '../shared/password-strength.component';

@Component({
  selector: 'app-admin-libraries',
  imports: [FormGuardDirective, FormsModule, PasswordStrengthComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h1 class="h3 mb-3"><i class="bi bi-building text-primary"></i> Rețeaua de biblioteci</h1>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

    <form btFormGuard class="card card-body mb-4" #f="ngForm" (ngSubmit)="save()">
      <h2 class="h6">{{ editingId ? 'Editează biblioteca' : 'Adaugă o bibliotecă' }}</h2>
      <div class="row g-2">
        <div class="col-md-4"><label class="form-label small">Nume</label><input class="form-control" name="name" [(ngModel)]="form.name" required /></div>
        <div class="col-md-3"><label class="form-label small">Oraș</label><input class="form-control" name="city" [(ngModel)]="form.city" required /></div>
        <div class="col-md-5"><label class="form-label small">Adresă</label><input class="form-control" name="address" [(ngModel)]="form.address" required /></div>
        <div class="col-md-3"><label class="form-label small" for="f-a-libraries-lat">Latitudine</label><input id="f-a-libraries-lat" class="form-control" type="number" step="0.000001" name="lat" [(ngModel)]="form.latitude" /></div>
        <div class="col-md-3"><label class="form-label small" for="f-a-libraries-lon">Longitudine</label><input id="f-a-libraries-lon" class="form-control" type="number" step="0.000001" name="lon" [(ngModel)]="form.longitude" /></div>
        <div class="col-md-2"><label class="form-label small">Telefon</label><input class="form-control" name="phone" [(ngModel)]="form.phone" /></div>
        <div class="col-md-4"><label class="form-label small" for="f-a-libraries-hours">Program</label><input id="f-a-libraries-hours" class="form-control" name="hours" [(ngModel)]="form.openingHours" placeholder="L–V 9:00–18:00" /></div>
      </div>
      <div class="small text-muted mt-2"><i class="bi bi-geo-alt"></i> Coordonatele se completează automat din adresă și oraș (OpenStreetMap). Le poți și corecta manual.
        <button type="button" class="btn btn-sm btn-soft ms-2" (click)="locate()" [disabled]="locating || !form.address || !form.city">
          <i class="bi bi-search"></i> {{ locating ? 'Caut…' : 'Caută coordonatele' }}</button></div>
      <div class="mt-3 d-flex gap-2">
        <button class="btn btn-gradient" type="submit" [disabled]="locating">{{ editingId ? 'Salvează' : 'Adaugă' }}</button>
        @if (editingId) { <button class="btn btn-outline-secondary" type="button" (click)="reset()">Renunță</button> }
      </div>
    </form>

    <div class="table-responsive mb-5">
      <table class="table align-middle">
        <thead><tr><th>Nume</th><th>Oraș</th><th>Adresă</th><th>Coordonate</th><th></th></tr></thead>
        <tbody>
          @for (l of libraries; track l.id) {
            <tr>
              <td>{{ l.name }}</td><td>{{ l.city }}</td><td class="text-muted">{{ l.address }}</td>
              <td class="small text-muted">{{ l.latitude }}, {{ l.longitude }}</td>
              <td class="text-end text-nowrap">
                <button class="btn btn-sm btn-outline-primary me-1" (click)="edit(l)">Editează</button>
                <button class="btn btn-sm btn-outline-danger" (click)="remove(l)">Șterge</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    <h2 class="h4 mb-3"><i class="bi bi-person-badge text-primary"></i> Bibliotecari</h2>
    <form [btFormGuard]="!strong()" btFormGuardMessage="Verifică câmpurile marcate și cerințele parolei, apoi încearcă din nou." class="card card-body mb-3" #g="ngForm" (ngSubmit)="addLibrarian(g)">
      <div class="row g-2">
        <div class="col-md-3"><label class="form-label small" for="f-a-libraries-u">Username</label><input spellcheck="false" id="f-a-libraries-u" class="form-control" name="u" [(ngModel)]="lib.username" required /></div>
        <div class="col-md-3"><label class="form-label small" for="f-a-libraries-p">Parolă puternică</label><input id="f-a-libraries-p" class="form-control" type="text" name="p" [(ngModel)]="lib.password" required maxlength="72" autocomplete="new-password" />
          <app-password-strength [password]="lib.password" [hints]="[lib.username, lib.email]" /></div>
        <div class="col-md-3"><label class="form-label small" for="f-a-libraries-fn">Prenume</label><input id="f-a-libraries-fn" class="form-control" name="fn" [(ngModel)]="lib.firstName" required /></div>
        <div class="col-md-3"><label class="form-label small" for="f-a-libraries-ln">Nume</label><input id="f-a-libraries-ln" class="form-control" name="ln" [(ngModel)]="lib.lastName" required /></div>
        <div class="col-md-4"><label class="form-label small" for="f-a-libraries-em">Email</label><input spellcheck="false" id="f-a-libraries-em" class="form-control" type="email" name="em" [(ngModel)]="lib.email" required /></div>
        <div class="col-md-3"><label class="form-label small" for="f-a-libraries-ph">Telefon</label><input id="f-a-libraries-ph" class="form-control" name="ph" [(ngModel)]="lib.phone" required /></div>
        <div class="col-md-3">
          <select class="form-select" name="lb" [(ngModel)]="lib.libraryId" required>
            <option [ngValue]="null" disabled>Biblioteca…</option>
            @for (l of libraries; track l.id) { <option [ngValue]="l.id">{{ l.name }}</option> }
          </select></div>
        <div class="col-md-2 d-grid"><button class="btn btn-gradient" type="submit">Creează</button></div>
      </div>
    </form>
    <div class="table-responsive">
      <table class="table align-middle">
        <thead><tr><th>Username</th><th>Nume</th><th>Email</th><th>Biblioteca</th></tr></thead>
        <tbody>
          @for (u of librarians; track u.id) {
            <tr><td>{{ u.username }}</td><td>{{ u.firstName }} {{ u.lastName }}</td><td>{{ u.email }}</td><td>{{ u.libraryName }}</td></tr>
          } @empty { <tr><td colspan="4" class="text-muted">Niciun bibliotecar încă.</td></tr> }
        </tbody>
      </table>
    </div>
  `,
})
export class AdminLibrariesComponent implements OnInit {
  libraries: Library[] = [];
  librarians: AdminUser[] = [];
  form: LibraryForm = this.empty();
  lib: NewLibrarian = this.emptyLib();
  editingId: number | null = null;
  error = '';

  locating = false;

  constructor(private svc: LibraryService, private toasts: ToastService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.svc.list().subscribe({ next: l => (this.libraries = l), error: e => (this.error = errorMessage(e)) });
    this.svc.librarians().subscribe({ next: l => (this.librarians = l), error: e => (this.error = errorMessage(e)) });
  }

  private empty(): LibraryForm { return { name: '', city: '', address: '', latitude: null, longitude: null, phone: '', openingHours: '' }; }
  strong(): boolean { return isStrong(this.lib.password, [this.lib.username, this.lib.email]); }

  private emptyLib(): NewLibrarian { return { username: '', password: '', firstName: '', lastName: '', email: '', phone: '', libraryId: null }; }

  reset(): void { this.editingId = null; this.form = this.empty(); }

  edit(l: Library): void {
    this.editingId = l.id;
    this.form = { name: l.name, city: l.city, address: l.address, latitude: l.latitude, longitude: l.longitude, phone: l.phone ?? '', openingHours: l.openingHours ?? '' };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Adresa -> coordonate, prin Nominatim (OpenStreetMap). Daca strada nu e gasita, incearca doar orasul. */
  async locate(): Promise<boolean> {
    this.error = '';
    this.locating = true;
    try {
      const attempts = [
        { q: `${this.form.address}, ${this.form.city}, România`, exact: true },
        { q: `${this.form.city}, România`, exact: false },
      ];
      for (const a of attempts) {
        const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=ro&q=${encodeURIComponent(a.q)}`);
        const found = r.ok ? await r.json() : [];
        if (found.length) {
          this.form.latitude = Math.round(parseFloat(found[0].lat) * 1e6) / 1e6;
          this.form.longitude = Math.round(parseFloat(found[0].lon) * 1e6) / 1e6;
          if (!a.exact) { this.toasts.info('Strada nu a fost găsită; am folosit centrul orașului. Poți corecta manual.'); }
          return true;
        }
      }
      this.error = 'Nu am găsit adresa. Verifică adresa și orașul sau introdu coordonatele manual.';
      return false;
    } catch {
      this.error = 'Căutarea coordonatelor nu a mers (fără internet?). Introdu-le manual.';
      return false;
    } finally {
      this.locating = false;
      this.cdr.detectChanges();
    }
  }

  async save(): Promise<void> {
    this.error = '';
    if (this.form.latitude === null || this.form.longitude === null || this.form.latitude === undefined || this.form.longitude === undefined) {
      if (!(await this.locate())) { return; }
    }
    const call = this.editingId ? this.svc.update(this.editingId, this.form) : this.svc.create(this.form);
    call.subscribe({
      next: () => { this.toasts.success('Biblioteca a fost salvată.'); this.reset(); this.load(); },
      error: e => (this.error = errorMessage(e)),
    });
  }

  remove(l: Library): void {
    if (!confirm(`Ștergi biblioteca „${l.name}”?`)) { return; }
    this.error = '';
    this.svc.remove(l.id).subscribe({
      next: () => { this.toasts.success('Biblioteca a fost ștearsă.'); this.load(); },
      error: e => (this.error = errorMessage(e)),
    });
  }

  addLibrarian(g: { resetForm: () => void }): void {
    this.error = '';
    this.svc.createLibrarian(this.lib).subscribe({
      next: u => { this.toasts.success(`Bibliotecar creat: ${u.username}.`); this.lib = this.emptyLib(); g.resetForm(); this.load(); },
      error: e => (this.error = errorMessage(e)),
    });
  }
}
