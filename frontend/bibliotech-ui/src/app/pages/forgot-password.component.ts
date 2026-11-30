import { FormGuardDirective } from '../shared/form-guard.directive';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { errorMessage } from '../core/api';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { isStrong } from '../core/password-policy';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PasswordStrengthComponent } from '../shared/password-strength.component';

/** Parola uitata: pasul 1 = emailul, pasul 2 = codul primit + parola noua. */
@Component({
  selector: 'app-forgot-password',
  imports: [FormGuardDirective, FormsModule, RouterLink, PasswordStrengthComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="row justify-content-center" data-aos="zoom-in">
      <div class="col-md-6 col-lg-5">
        <div class="card"><div class="card-body p-4 p-md-5">
          <div class="text-center mb-4">
            <div class="brand-icon mx-auto mb-3" style="width:64px;height:64px;font-size:1.8rem;border-radius:20px"><i class="bi bi-key"></i></div>
            <h2 class="h4 mb-1">Ai uitat parola?</h2>
            <p class="text-muted small mb-0">
              @if (step === 1) { Introdu emailul contului și îți trimitem un cod de resetare. }
              @else { Introdu codul primit pe email (valabil 15 minute) și alege o parolă nouă. }
            </p>
          </div>
          @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }
          @if (message) { <div class="alert alert-success" role="status"><i class="bi bi-check-circle me-1"></i>{{ message }}</div> }

          @if (step === 1) {
            <form btFormGuard (ngSubmit)="sendCode()" #f1="ngForm">
              <div class="mb-3">
                <label class="form-label" for="email">Email</label>
                <input spellcheck="false" id="email" class="form-control form-control-lg" type="email" name="email" [(ngModel)]="email" required autofocus />
              </div>
              <button class="btn btn-primary w-100" type="submit" [disabled]="loading">
                {{ loading ? 'Se trimite…' : 'Trimite codul' }}
              </button>
            </form>
            <p class="small text-muted mt-3 mb-0">Nu ai acces la email? Cere unui administrator să îți reseteze parola la sediul bibliotecii.</p>
          } @else {
            <form [btFormGuard]="!strong()" btFormGuardMessage="Verifică câmpurile marcate și cerințele parolei, apoi încearcă din nou." (ngSubmit)="reset()" #f2="ngForm">
              <div class="mb-3">
                <label class="form-label" for="code">Cod</label>
                <input spellcheck="false" id="code" class="form-control form-control-lg text-center fw-bold" style="letter-spacing:.5em" name="code" [(ngModel)]="code" required maxlength="6" inputmode="numeric" />
              </div>
              <div class="mb-3">
                <label class="form-label" for="np">Parolă nouă</label>
                <div class="input-group">
                  <input id="np" class="form-control" [type]="showPass ? 'text' : 'password'" name="np" [(ngModel)]="newPassword" required maxlength="72" autocomplete="new-password" />
                  <button class="btn btn-soft" type="button" (click)="showPass = !showPass"><i class="bi" [class.bi-eye]="!showPass" [class.bi-eye-slash]="showPass"></i></button>
                </div>
                <app-password-strength [password]="newPassword" [hints]="[email]" />
              </div>
              <button class="btn btn-primary w-100" type="submit" [disabled]="loading">
                {{ loading ? 'Se salvează…' : 'Schimbă parola' }}
              </button>
            </form>
            <div class="mt-3 small"><a href="javascript:void(0)" (click)="step = 1; message = ''">Trimite alt cod</a></div>
          }
          <div class="mt-3 small text-center"><a routerLink="/login">Înapoi la autentificare</a></div>
        </div></div>
      </div>
    </div>
  `,
})
export class ForgotPasswordComponent {
  step = 1;
  email = '';
  code = '';
  newPassword = '';
  strong(): boolean { return isStrong(this.newPassword, [this.email]); }
  showPass = false;
  error = '';
  message = '';
  loading = false;

  constructor(private auth: AuthService, private router: Router, private toasts: ToastService) {}

  sendCode(): void {
    this.error = ''; this.message = ''; this.loading = true;
    this.auth.forgotPassword(this.email.trim()).subscribe({
      next: r => { this.loading = false; this.message = r.message; this.step = 2; },
      error: err => { this.loading = false; this.error = errorMessage(err); },
    });
  }

  reset(): void {
    this.error = ''; this.message = ''; this.loading = true;
    this.auth.resetPassword(this.email.trim(), this.code.trim(), this.newPassword).subscribe({
      next: r => { this.loading = false; this.toasts.success(r.message); this.router.navigate(['/login']); },
      error: err => { this.loading = false; this.error = errorMessage(err); },
    });
  }
}
