import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { errorMessage } from '../core/api';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="row justify-content-center" data-aos="zoom-in">
      <div class="col-lg-9">
        <div class="card auth-card">
          <div class="row g-0">
            <div class="col-md-5 auth-side p-4 p-md-5 d-flex flex-column justify-content-center">
              <p class="h3 mb-2">Bine ai revenit!</p>
              <p class="mb-0 opacity-75">Intră în cont ca să vezi împrumuturile tale și să descoperi noi cărți.</p>
              <i class="bi bi-book-half big"></i>
            </div>
            <div class="col-md-7 p-4 p-md-5">
              <h1 class="h4 mb-4">Autentificare</h1>
              @if (error) {
                <div class="alert alert-danger" role="alert"><i class="bi bi-exclamation-circle me-1"></i>{{ error }}</div>
              }
              @if (problems.length) {
                <div class="alert alert-danger" role="alert"><ul class="form-error-list">@for (p of problems; track p) { <li>{{ p }}</li> }</ul></div>
              }
              <form (ngSubmit)="submit()" #f="ngForm" [class.was-submitted]="submitted" novalidate>
                <div class="mb-3">
                  <label class="form-label" for="username">Username sau email</label>
                  <input spellcheck="false" id="username" class="form-control form-control-lg" name="username" [(ngModel)]="username" required autofocus autocomplete="username" [attr.aria-invalid]="submitted && !username.trim() ? 'true' : null" />
                </div>
                <div class="mb-4">
                  <div class="d-flex justify-content-between">
                    <label class="form-label" for="password">Parolă</label>
                    <a routerLink="/forgot-password" class="small">Ai uitat parola?</a>
                  </div>
                  <div class="input-group input-group-lg">
                    <input id="password" class="form-control" [type]="showPass ? 'text' : 'password'" name="password" [(ngModel)]="password" required autocomplete="current-password" [attr.aria-invalid]="submitted && !password ? 'true' : null" />
                    <button class="btn btn-soft" type="button" (click)="showPass = !showPass" [attr.aria-label]="showPass ? 'Ascunde parola' : 'Arată parola'">
                      <i class="bi" [class]="showPass ? 'bi-eye-slash' : 'bi-eye'"></i>
                    </button>
                  </div>
                </div>
                <button class="btn btn-primary btn-lg w-100" type="submit" [disabled]="loading">
                  @if (loading) { <span class="spinner-border spinner-border-sm me-2"></span> }
                  {{ loading ? 'Se verifică…' : 'Intră în cont' }}
                </button>
              </form>
              <p class="mt-4 mb-0 small">Nu ai cont? <a routerLink="/register" class="fw-semibold">Înregistrează-te</a></p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  username = '';
  password = '';
  error = '';
  loading = false;
  showPass = false;
  submitted = false;
  problems: string[] = [];

  constructor(private auth: AuthService, private router: Router, private toasts: ToastService) {}

  submit(): void {
    this.error = '';
    this.submitted = true;
    this.problems = [];
    if (!this.username.trim()) { this.problems.push('Introdu username-ul sau emailul.'); }
    if (!this.password) { this.problems.push('Introdu parola.'); }
    if (this.problems.length) {
      document.getElementById(!this.username.trim() ? 'username' : 'password')?.focus();
      return;
    }
    this.loading = true;
    this.auth.login(this.username, this.password).subscribe({
      next: user => {
        this.loading = false;
        this.toasts.success(`Salut, ${user.firstName}!`);
        this.router.navigate([user.role === 'ADMIN' ? '/admin/users' : '/books']);
      },
      error: err => {
        this.loading = false;
        if (err?.error?.message === 'EMAIL_NOT_VERIFIED') {
          this.router.navigate(['/verify-email'], { queryParams: { username: this.username } });
          return;
        }
        this.error = errorMessage(err);
      },
    });
  }
}
