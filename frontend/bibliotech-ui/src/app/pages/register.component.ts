import { Component, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { errorMessage } from '../core/api';
import { AuthService } from '../core/auth.service';
import { COUNTIES } from '../core/counties';
import { geocodeAddress } from '../core/geocode';
import { isStrong } from '../core/password-policy';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PasswordStrengthComponent } from '../shared/password-strength.component';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink, PasswordStrengthComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="row justify-content-center" data-aos="fade-up">
      <div class="col-lg-8">
        <div class="card">
          <div class="card-body p-4 p-md-5">
            <h1 class="h4 mb-1">Cont nou</h1>
            <p class="text-muted small">
              Îți trimitem un cod pe email, apoi un administrator îți validează actul de identitate.
            </p>
            @if (error) {
              <div class="alert alert-danger" role="alert">{{ error }}</div>
            }
            @if (problems.length) {
              <div class="alert alert-danger" role="alert" id="form-problems" tabindex="-1">
                <strong>Mai avem nevoie de câteva lucruri:</strong>
                <ul class="form-error-list mt-1">@for (p of problems; track p) { <li>{{ p }}</li> }</ul>
              </div>
            }
            <form (ngSubmit)="submit()" #f="ngForm" [class.was-submitted]="submitted" novalidate>
              <div class="row g-3">
                <div class="col-md-6">
                  <label class="form-label" for="firstName">Prenume</label>
                  <input id="firstName" autocomplete="given-name" class="form-control" name="firstName" [(ngModel)]="model.firstName" required />
                </div>
                <div class="col-md-6">
                  <label class="form-label" for="lastName">Nume</label>
                  <input id="lastName" autocomplete="family-name" class="form-control" name="lastName" [(ngModel)]="model.lastName" required />
                </div>
                <div class="col-md-6">
                  <label class="form-label" for="username">Username</label>
                  <input spellcheck="false" id="username" autocomplete="username" class="form-control" name="username" [(ngModel)]="model.username" required minlength="3" />
                </div>
                <div class="col-md-6">
                  <label class="form-label" for="phone">Telefon</label>
                  <input id="phone" autocomplete="tel" class="form-control" name="phone" [(ngModel)]="model.phone" required />
                </div>
                <div class="col-12">
                  <label class="form-label" for="email">Email</label>
                  <input spellcheck="false" id="email" autocomplete="email" class="form-control" type="email" name="email" [(ngModel)]="model.email" required />
                </div>
                <div class="col-md-8">
                  <label class="form-label" for="street">Strada</label>
                  <input id="street" autocomplete="address-line1" class="form-control" name="street" [(ngModel)]="model.street" required placeholder="ex: Bd. Preciziei" />
                </div>
                <div class="col-md-4">
                  <label class="form-label" for="streetNumber">Număr</label>
                  <input id="streetNumber" autocomplete="off" class="form-control" name="streetNumber" [(ngModel)]="model.streetNumber" required placeholder="ex: 24" />
                </div>
                <div class="col-md-6">
                  <label class="form-label" for="city">Localitate</label>
                  <input id="city" autocomplete="address-level2" class="form-control" name="city" [(ngModel)]="model.city" required placeholder="ex: București" />
                </div>
                <div class="col-md-6">
                  <label class="form-label" for="county">Județ</label>
                  <select id="county" class="form-select" name="county" [(ngModel)]="model.county" required>
                    <option value="" disabled>Alege județul</option>
                    @for (c of counties; track c) { <option [value]="c">{{ c }}</option> }
                  </select>
                </div>
                <div class="col-12 form-text mt-1">Din adresă aflăm coordonatele și te alocăm bibliotecii cele mai apropiate. O poți schimba oricând din profil.</div>
                <div class="col-12">
                  <label class="form-label" for="password">Parolă</label>
                  <div class="input-group">
                    <input id="password" class="form-control" [type]="showPass ? 'text' : 'password'" name="password" [(ngModel)]="model.password" required maxlength="72" autocomplete="new-password" />
                    <button class="btn btn-soft" type="button" (click)="showPass = !showPass" [attr.aria-label]="showPass ? 'Ascunde parola' : 'Arată parola'">
                      <i class="bi" [class]="showPass ? 'bi-eye-slash' : 'bi-eye'"></i>
                    </button>
                  </div>
                  <app-password-strength [password]="model.password" [hints]="[model.username, model.email, model.firstName, model.lastName]" />
                </div>
                <div class="col-12">
                  <label class="form-label" for="idDocument">Act de identitate (PDF, JPG sau PNG, maximum 5 MB)</label>
                  <input id="idDocument" class="form-control" type="file" accept=".pdf,.jpg,.jpeg,.png" (change)="onFile($event)" />
                </div>
              </div>
              <button class="btn btn-primary btn-lg w-100 mt-4" type="submit" [disabled]="loading">
                {{ loading ? 'Se caută adresa și se trimite…' : 'Creează contul' }}
              </button>
            </form>
            <p class="mt-3 mb-0 small">Ai deja cont? <a routerLink="/login">Autentifică-te</a></p>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class RegisterComponent {
  strong(): boolean { return isStrong(this.model.password, [this.model.username, this.model.email, this.model.firstName, this.model.lastName]); }

  model = { firstName: '', lastName: '', username: '', phone: '', email: '', password: '', street: '', streetNumber: '', city: '', county: '' };
  counties = COUNTIES;
  file: File | null = null;
  error = '';
  loading = false;
  showPass = false;
  submitted = false;
  problems: string[] = [];

  private static readonly FIELDS: [keyof RegisterComponent['model'], string][] = [
    ['firstName', 'Prenume'], ['lastName', 'Nume'], ['username', 'Username'], ['phone', 'Telefon'], ['email', 'Email'],
    ['street', 'Strada'], ['streetNumber', 'Număr'], ['city', 'Localitate'], ['county', 'Județ'], ['password', 'Parolă'],
  ];

  constructor(private auth: AuthService, private router: Router, private cdr: ChangeDetectorRef) {}

  onFile(event: Event): void {
    this.file = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  async submit(): Promise<void> {
    this.submitted = true;
    this.error = '';
    const problems: string[] = [];
    let firstId = '';
    for (const [key, label] of RegisterComponent.FIELDS) {
      if (!String(this.model[key]).trim()) { problems.push(`Completează câmpul „${label}”.`); firstId = firstId || key; }
    }
    if (this.model.username.trim() && this.model.username.trim().length < 3) { problems.push('Username-ul are nevoie de cel puțin 3 caractere.'); firstId = firstId || 'username'; }
    if (this.model.email.trim() && !/^\S+@\S+\.\S+$/.test(this.model.email.trim())) { problems.push('Introdu un email de forma nume@domeniu.ro.'); firstId = firstId || 'email'; }
    if (this.model.password && !this.strong()) { problems.push('Parola nu respectă încă toate cerințele de sub câmp.'); firstId = firstId || 'password'; }
    const file = this.file;
    if (!file) { problems.push('Adaugă actul de identitate (PDF, JPG sau PNG, maximum 5 MB).'); firstId = firstId || 'idDocument'; }
    this.problems = problems;
    if (problems.length || !file) {
      this.cdr.detectChanges();
      document.getElementById('form-problems')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      document.getElementById(firstId)?.focus({ preventScroll: true });
      return;
    }
    this.loading = true;
    // coordonatele adresei: din ele backend-ul alege cea mai apropiata biblioteca
    const geo = await geocodeAddress(this.model);
    const form = new FormData();
    Object.entries(this.model).forEach(([k, v]) => form.append(k, v));
    if (geo) {
      form.append('latitude', String(geo.lat));
      form.append('longitude', String(geo.lon));
    }
    form.append('idDocument', file);
    this.auth.register(form).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/verify-email'], { queryParams: { username: this.model.username } });
      },
      error: err => {
        this.loading = false;
        this.error = errorMessage(err);
        this.cdr.detectChanges();
      },
    });
  }
}
