import { Component, OnInit, ChangeDetectionStrategy, HostListener } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import AOS from 'aos';
import { filter } from 'rxjs';
import { AdminService } from './core/admin.service';
import { AppointmentService } from './core/appointment.service';
import { AuthService } from './core/auth.service';
import { AccentService } from './core/accent.service';
import { ThemeService } from './core/theme.service';
import { ToastService } from './core/toast.service';

@Component({
  selector: 'app-root',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './app.html',
})
export class App implements OnInit {
  scrolled = false;

  /** Linkul "Sari la conținut": mută focusul în zona principală. */
  focusMain(): void {
    const m = document.getElementById('main');
    m?.focus();
    m?.scrollIntoView();
  }
  menuOpen = false;
  paletteOpen = false;
  gestOpen = false;
  apptPending = 0;
  /** Pe login / inregistrare / resetare parola meniul se reduce la „Biblioteci” (harta) si comutatorul light/dark. */
  authPage = App.isAuthUrl(window.location.pathname);

  constructor(
    public auth: AuthService,
    public admin: AdminService,
    public theme: ThemeService,
    private accent: AccentService,
    private toasts: ToastService,
    private router: Router,
    private appts: AppointmentService,
  ) {
    this.auth.ensureLoaded().subscribe();
    let wasLoggedIn = false;
    this.auth.user$.subscribe(u => {
      this.accent.fromUser(u);
      // orice iesire din cont (buton, sesiune expirata, stergere cont) readuce culoarea implicita
      if (!u && wasLoggedIn) { this.accent.saveLocal(null); }
      wasLoggedIn = !!u;
    });
    window.addEventListener('scroll', () => (this.scrolled = window.scrollY > 10), { passive: true });
  }

  ngOnInit(): void {
    AOS.init({ duration: 600, easing: 'ease-out-cubic', once: true, offset: 40 });
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => {
      this.menuOpen = false;
      this.authPage = App.isAuthUrl(this.router.url);
      this.paletteOpen = false;
      this.gestOpen = false;
      if (this.auth.isStaff) {
        this.admin.refreshPending();
        this.appts.pendingCount().subscribe({ next: r => (this.apptPending = r.count), error: () => (this.apptPending = 0) });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => AOS.refreshHard(), 60);
    });
  }

  /** Escape inchide meniul de gestiune, paleta si meniul mobil. */
  @HostListener('document:keydown.escape')
  closeMenus(): void {
    this.paletteOpen = false;
    this.gestOpen = false;
    this.menuOpen = false;
  }

  private static isAuthUrl(url: string): boolean {
    return /^\/(login|register|forgot-password|verify-email)(\/|\?|#|$)/.test(url);
  }

  logout(): void {
    const done = () => {
      this.accent.saveLocal(null); // dupa iesire revine culoarea implicita
      this.toasts.info('Te-ai deconectat. Pe curând!');
      this.router.navigate(['/login']);
    };
    this.auth.logout().subscribe({
      next: done,
      error: () => { this.auth.clear(); done(); },
    });
  }
}
