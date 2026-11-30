import { FormGuardDirective } from '../shared/form-guard.directive';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { errorMessage, fileUrl } from '../core/api';
import { AuthService } from '../core/auth.service';
import { COUNTIES } from '../core/counties';
import { geocodeAddress } from '../core/geocode';
import { User } from '../core/models';
import { ProfileService } from '../core/profile.service';
import { ToastService } from '../core/toast.service';
import { isStrong } from '../core/password-policy';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PasswordStrengthComponent } from '../shared/password-strength.component';
import { AccentPickerComponent } from '../shared/accent-picker.component';

@Component({
  selector: 'app-profile',
  imports: [FormGuardDirective, FormsModule, RouterLink, PasswordStrengthComponent, AccentPickerComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (user) {
      <div class="card shadow-sm mb-4 overflow-hidden">
        <div class="profile-banner" [style.background-image]="banner() ? 'url(' + banner() + ')' : null"></div>
        <div class="card-body d-flex align-items-center gap-3">
          @if (avatar()) {
            <img [src]="avatar()" class="rounded-circle avatar" alt="Avatar" />
          } @else {
            <div class="rounded-circle avatar avatar-empty d-flex align-items-center justify-content-center">
              {{ user.firstName.charAt(0) }}{{ user.lastName.charAt(0) }}
            </div>
          }
          <div>
            <div class="h5 mb-0">{{ user.firstName }} {{ user.lastName }}</div>
            <div class="text-muted small">{{ user.username }} · {{ user.email }}</div>
            @if (user.role === 'LIBRARIAN' && user.libraryName) {
              <div class="small"><i class="bi bi-building text-primary"></i> Bibliotecar la <strong>{{ user.libraryName }}</strong></div>
            }
          </div>
        </div>
      </div>

      @if (info) { <div class="alert alert-success" role="status">{{ info }}</div> }
      @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }

      <div class="row g-4">
        <div class="col-lg-6">
          <div class="card shadow-sm h-100"><div class="card-body">
            <h3 class="h6">Datele mele</h3>
            <form btFormGuard (ngSubmit)="saveProfile()" #pf="ngForm">
              <div class="row g-2">
                <div class="col-6"><label class="form-label small">Prenume</label>
                  <input class="form-control" name="firstName" [(ngModel)]="form.firstName" required /></div>
                <div class="col-6"><label class="form-label small">Nume</label>
                  <input class="form-control" name="lastName" [(ngModel)]="form.lastName" required /></div>
                <div class="col-12"><label class="form-label small">Email</label>
                  <input spellcheck="false" class="form-control" type="email" name="email" [(ngModel)]="form.email" required /></div>
                <div class="col-12"><label class="form-label small">Telefon</label>
                  <input class="form-control" name="phone" [(ngModel)]="form.phone" required /></div>
                <div class="col-8"><label class="form-label small" for="f-profile-street">Strada</label>
                  <input id="f-profile-street" class="form-control" name="street" [(ngModel)]="form.street" placeholder="ex: Bd. Preciziei" /></div>
                <div class="col-4"><label class="form-label small">Număr</label>
                  <input class="form-control" name="streetNumber" [(ngModel)]="form.streetNumber" /></div>
                <div class="col-6"><label class="form-label small">Localitate</label>
                  <input class="form-control" name="city" [(ngModel)]="form.city" /></div>
                <div class="col-6"><label class="form-label small">Județ</label>
                  <select class="form-select" name="county" [(ngModel)]="form.county">
                    <option value="">—</option>
                    @for (c of counties; track c) { <option [value]="c">{{ c }}</option> }
                  </select></div>
              </div>
              <div class="small mt-2">
                @if (user.homeLibraryName) {
                  <i class="bi bi-building text-primary"></i> Cea mai apropiată bibliotecă: <strong>{{ user.homeLibraryName }}</strong>
                  @if (user.homeLibraryKm !== null) { <span class="text-muted">· la {{ user.homeLibraryKm }} km în linie dreaptă</span> }
                  <a routerLink="/libraries" class="ms-1">Vezi traseul</a>
                } @else {
                  <span class="text-muted"><i class="bi bi-geo-alt"></i> Completează adresa ca să fii alocat celei mai apropiate biblioteci.</span>
                }
              </div>
              <button class="btn btn-primary mt-3" type="submit">Salvează</button>
            </form>
          </div></div>
        </div>

        <div class="col-lg-6">
          <div class="card shadow-sm mb-4"><div class="card-body">
            <h3 class="h6">Aspect: culoare de accent</h3>
            <p class="text-muted small">Alege culoarea butoanelor, a gradientelor și a evidențierilor. Se salvează în contul tău.</p>
            <app-accent-picker></app-accent-picker>
          </div></div>

          <div class="card shadow-sm mb-4"><div class="card-body">
            <h3 class="h6">Poze</h3>
            <div class="mb-2"><label class="form-label small">Avatar (JPG/PNG)</label>
              <input class="form-control" type="file" accept=".jpg,.jpeg,.png" (change)="uploadAvatar($event)" /></div>
            <div><label class="form-label small">Banner (JPG/PNG)</label>
              <input class="form-control" type="file" accept=".jpg,.jpeg,.png" (change)="uploadBanner($event)" /></div>
          </div></div>

          <div class="card shadow-sm mb-4"><div class="card-body">
            <h3 class="h6">Schimbă parola</h3>
            <form [btFormGuard]="!strong()" btFormGuardMessage="Completează parola curentă și o parolă nouă care respectă cerințele." (ngSubmit)="changePassword()" #pw="ngForm">
              <label class="form-label small" for="f-profile-current">Parola curentă</label><input id="f-profile-current" autocomplete="current-password" class="form-control mb-2" type="password" name="current" [(ngModel)]="pass.current" required />
              <label class="form-label small" for="f-profile-next">Parola nouă</label>
              <input id="f-profile-next" class="form-control mb-2" type="password" name="next" [(ngModel)]="pass.next" required maxlength="72" autocomplete="new-password" />
              <app-password-strength [password]="pass.next" [hints]="[auth.user?.username ?? '', auth.user?.email ?? '']" />
              <button class="btn btn-outline-primary mt-2" type="submit">Schimbă parola</button>
            </form>
          </div></div>

          <div class="card border-danger shadow-sm"><div class="card-body">
            <h3 class="h6 text-danger">Șterge contul</h3>
            <p class="small text-muted mb-2">
              Datele tale personale se șterg, iar istoricul împrumuturilor rămâne anonim.
              Nu poți șterge contul cât timp ai cărți neîntoarse.
            </p>
            <form btFormGuard (ngSubmit)="deleteAccount()" #df="ngForm">
              <label class="form-label small" for="f-profile-del">Parola ta</label><input id="f-profile-del" autocomplete="current-password" class="form-control mb-2" type="password" name="del" [(ngModel)]="deletePassword" required />
              <button class="btn btn-danger" type="submit">Șterge definitiv contul</button>
            </form>
          </div></div>
        </div>
      </div>
    }
  `,
})
export class ProfileComponent implements OnInit {
  user: User | null = null;
  form = { firstName: '', lastName: '', email: '', phone: '', street: '', streetNumber: '', city: '', county: '' };
  counties = COUNTIES;
  pass = { current: '', next: '' };
  deletePassword = '';
  strong(): boolean { return isStrong(this.pass.next, [this.auth.user?.username ?? '', this.auth.user?.email ?? '']); }
  info = '';
  error = '';

  constructor(public auth: AuthService, private profile: ProfileService, private router: Router, private toasts: ToastService) {}

  ngOnInit(): void {
    this.auth.user$.subscribe(u => {
      this.user = u;
      if (u) {
        this.form = { firstName: u.firstName, lastName: u.lastName, email: u.email, phone: u.phone,
          street: u.street ?? '', streetNumber: u.streetNumber ?? '', city: u.city ?? '', county: u.county ?? '' };
      }
    });
  }

  avatar(): string | null { return fileUrl(this.user?.avatarId); }
  banner(): string | null { return fileUrl(this.user?.bannerId); }

  private reset(): void { this.info = ''; this.error = ''; }

  async saveProfile(): Promise<void> {
    this.reset();
    const f = this.form;
    const parts = [f.street, f.streetNumber, f.city, f.county].map(v => v.trim());
    const any = parts.some(Boolean);
    if (any && parts.some(v => !v)) {
      this.error = 'Completează toate câmpurile adresei (strada, număr, localitate, județ) sau lasă-le pe toate goale.';
      return;
    }
    const body: { firstName: string; lastName: string; email: string; phone: string; street?: string; streetNumber?: string; city?: string; county?: string; latitude?: number | null; longitude?: number | null } = { ...f };
    // coordonate noi doar daca adresa s-a schimbat; altfel backend-ul pastreaza ce are
    const u = this.user;
    const changed = any && (u?.street !== parts[0] || u?.streetNumber !== parts[1] || u?.city !== parts[2] || u?.county !== parts[3] || u?.latitude == null);
    if (changed) {
      const geo = await geocodeAddress({ street: parts[0], streetNumber: parts[1], city: parts[2], county: parts[3] });
      if (geo) {
        body.latitude = geo.lat;
        body.longitude = geo.lon;
        if (!geo.exact) { this.toasts.info('Strada nu a fost găsită; am folosit centrul localității.'); }
      } else {
        this.toasts.info('Nu am putut localiza adresa, deci nu ai încă o bibliotecă alocată.');
      }
    }
    this.profile.update(body).subscribe({
      next: () => { this.info = 'Datele au fost salvate.'; this.toasts.success('Datele au fost salvate.'); },
      error: err => (this.error = errorMessage(err)),
    });
  }

  changePassword(): void {
    this.reset();
    this.profile.changePassword(this.pass.current, this.pass.next).subscribe({
      next: r => { this.info = r.message; this.pass = { current: '', next: '' }; },
      error: err => (this.error = errorMessage(err)),
    });
  }

  uploadAvatar(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) { return; }
    this.reset();
    this.profile.uploadAvatar(file).subscribe({
      next: () => (this.info = 'Avatarul a fost actualizat.'),
      error: err => (this.error = errorMessage(err)),
    });
  }

  uploadBanner(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) { return; }
    this.reset();
    this.profile.uploadBanner(file).subscribe({
      next: () => (this.info = 'Bannerul a fost actualizat.'),
      error: err => (this.error = errorMessage(err)),
    });
  }

  deleteAccount(): void {
    this.reset();
    if (!confirm('Sigur vrei să îți ștergi contul? Acțiunea nu poate fi anulată.')) { return; }
    this.profile.deleteAccount(this.deletePassword).subscribe({
      next: () => { this.auth.clear(); this.router.navigate(['/login']); },
      error: err => (this.error = errorMessage(err)),
    });
  }
}
