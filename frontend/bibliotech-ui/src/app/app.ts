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
    this.initPointerGlow();
    this.initReveal();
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

  /**
   * Lumina din carduri/rafturi si sferele din hero urmaresc cursorul. Scrie doar 4 variabile CSS pe elementul de sub cursor
   * (nu pe <html>, ca sa nu recalculeze stilurile intregii pagini); sare peste ecranele tactile.
   */
  private initPointerGlow(): void {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) { return; }
    let frame = 0;
    document.addEventListener('pointermove', (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>('.card, .shelf-stand, .hero, .cat-card, .lib-item');
      if (!el || frame) { return; }
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        el.style.setProperty('--mx', `${x}px`);
        el.style.setProperty('--my', `${y}px`);
        el.style.setProperty('--px', (x / r.width - 0.5).toFixed(3));
        el.style.setProperty('--py', (y / r.height - 0.5).toFixed(3));
      });
    }, { passive: true });
  }

  /**
   * Animatiile de intrare pornesc cand componenta ajunge in ecran: un IntersectionObserver pune clasa .in-view,
   * iar CSS-ul tine animatia in pauza pana atunci (fara JS sau cu "reduce motion" totul ruleaza/ramane vizibil).
   */
  private initReveal(): void {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
    const sel = '.enter, .review-item, .rv-summary, .bars, .genre-list, .ring-wrap, .stamp-grid, .split, .sent-bar, .kpi-detail-in, .shelf-item, .row > [class*="col"] > .card';
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add('in-view'); io.unobserve(e.target); }
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    const watch = (el: Element): void => { if (!seen.has(el)) { seen.add(el); io.observe(el); } };
    const scan = (root: ParentNode): void => root.querySelectorAll(sel).forEach(watch);
    document.documentElement.classList.add('reveal-on');
    scan(document);
    new MutationObserver(list => {
      for (const m of list) {
        m.addedNodes.forEach(n => { if (n instanceof Element) { if (n.matches(sel)) { watch(n); } scan(n); } });
      }
    }).observe(document.body, { childList: true, subtree: true });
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
