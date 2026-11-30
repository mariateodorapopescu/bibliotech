import { FormGuardDirective } from '../shared/form-guard.directive';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { errorMessage } from '../core/api';
import { AuthService } from '../core/auth.service';
import { celebrate } from '../core/confetti';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-verify-email',
  imports: [FormGuardDirective, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="row justify-content-center" data-aos="zoom-in">
      <div class="col-md-6 col-lg-5">
        <div class="card"><div class="card-body p-4 p-md-5">
          <div class="text-center mb-4">
            <div class="brand-icon mx-auto mb-3" style="width:64px;height:64px;font-size:1.8rem;border-radius:20px"><i class="bi bi-envelope-check"></i></div>
            <h2 class="h4 mb-1">Confirmă emailul</h2>
            <p class="text-muted small mb-0">Introdu codul de 6 cifre primit pe email (valabil 15 minute).</p>
          </div>
          @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }
          @if (message) { <div class="alert alert-success" role="status"><i class="bi bi-check-circle me-1"></i>{{ message }}</div> }
          <form btFormGuard (ngSubmit)="submit()" #f="ngForm">
            <div class="mb-3">
              <label class="form-label" for="username">Username</label>
              <input spellcheck="false" id="username" class="form-control" name="username" [(ngModel)]="username" required />
            </div>
            <div class="mb-3">
              <label class="form-label" for="code">Cod</label>
              <input spellcheck="false" id="code" class="form-control form-control-lg text-center fw-bold" style="letter-spacing:.5em" name="code" [(ngModel)]="code" required maxlength="6" inputmode="numeric" />
            </div>
            <button class="btn btn-primary w-100" type="submit">Confirmă</button>
          </form>
          <div class="d-flex justify-content-between mt-3 small">
            <a href="javascript:void(0)" (click)="resend()">Trimite alt cod</a>
            <a routerLink="/login">Înapoi la autentificare</a>
          </div>
        </div></div>
      </div>
    </div>
  `,
})
export class VerifyEmailComponent implements OnInit {
  username = '';
  code = '';
  error = '';
  message = '';

  constructor(private auth: AuthService, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.username = this.route.snapshot.queryParamMap.get('username') ?? '';
  }

  submit(): void {
    this.error = '';
    this.message = '';
    this.auth.verifyEmail(this.username, this.code).subscribe({
      next: r => { this.message = r.message; celebrate(); },
      error: err => (this.error = errorMessage(err)),
    });
  }

  resend(): void {
    this.error = '';
    this.message = '';
    this.auth.resendCode(this.username).subscribe({
      next: r => (this.message = r.message),
      error: err => (this.error = errorMessage(err)),
    });
  }
}
