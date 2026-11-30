import { Injectable } from '@angular/core';

/** Dark / light mode: seteaza data-bs-theme pe <html> si tine minte alegerea. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly key = 'bibliotech-theme';
  dark = false;

  constructor() {
    let saved: string | null = null;
    try { saved = localStorage.getItem(this.key); } catch { /* ignorat */ }
    this.dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.apply();
  }

  toggle(): void {
    this.dark = !this.dark;
    try { localStorage.setItem(this.key, this.dark ? 'dark' : 'light'); } catch { /* ignorat */ }
    this.apply();
  }

  private apply(): void {
    document.documentElement.setAttribute('data-bs-theme', this.dark ? 'dark' : 'light');
  }
}
