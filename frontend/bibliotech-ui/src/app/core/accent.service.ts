import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { API } from './api';
import { User } from './models';

export interface AccentPreset { name: string; color: string; }

/**
 * Culoarea de accent a interfetei. Se aplica prin variabile CSS pe <html> (--bt-primary etc.), deci toata aplicatia
 * (butoane, gradiente, link-uri, calendar) se coloreaza dintr-un singur loc. Se pastreaza local (instant, si inainte
 * de autentificare) si in contul utilizatorului (o urmareste pe orice dispozitiv).
 */
@Injectable({ providedIn: 'root' })
export class AccentService {
  static readonly DEFAULT = '#a35d6a';
  static readonly PRESETS: AccentPreset[] = [
    { name: 'Trandafir', color: '#a35d6a' },
    { name: 'Lavandă', color: '#8b5cf6' },
    { name: 'Indigo', color: '#6366f1' },
    { name: 'Albastru', color: '#3b82f6' },
    { name: 'Turcoaz', color: '#14b8a6' },
    { name: 'Salvie', color: '#5f8d6e' },
    { name: 'Auriu', color: '#d9a441' },
    { name: 'Coral', color: '#f2705a' },
  ];
  private readonly key = 'bibliotech-accent';
  color = AccentService.DEFAULT;

  constructor(private http: HttpClient) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(this.key); } catch { /* ignorat */ }
    this.apply(saved && /^#[0-9a-f]{6}$/i.test(saved) ? saved : AccentService.DEFAULT);
  }

  /** La autentificare / incarcarea profilului: culoarea din cont (daca exista) are prioritate. */
  fromUser(u: User | null): void {
    if (u?.accentColor) { this.apply(u.accentColor); this.remember(u.accentColor); }
  }

  /** Previzualizare imediata, fara salvare in cont. */
  preview(color: string): void {
    this.apply(color);
  }

  /** Salveaza alegerea in cont (null = revenire la culoarea implicita). */
  save(color: string | null): Observable<User> {
    const c = color ?? AccentService.DEFAULT;
    this.apply(c);
    this.remember(color ?? AccentService.DEFAULT);
    return this.http.put<User>(`${API}/me/accent`, { color }).pipe(tap(() => {}));
  }

  /** Doar local (vizitator neautentificat). */
  saveLocal(color: string | null): void {
    const c = color ?? AccentService.DEFAULT;
    this.apply(c);
    this.remember(c);
  }

  private remember(c: string): void {
    try { localStorage.setItem(this.key, c); } catch { /* ignorat */ }
  }

  private apply(hex: string): void {
    this.color = hex.toLowerCase();
    const [r, g, b] = AccentService.rgb(hex);
    const [h, s, l] = AccentService.hsl(r, g, b);
    const second = AccentService.hex(AccentService.fromHsl((h + 22) % 360, Math.min(1, s * 0.95), Math.min(0.78, l + 0.12)));
    const light = AccentService.hex(AccentService.fromHsl(h, Math.min(1, s), Math.max(l, 0.7)));
    // luminanta relativa: pe accente deschise (auriu) textul butoanelor devine inchis
    const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const root = document.documentElement.style;
    root.setProperty('--bt-primary', hex);
    root.setProperty('--bt-primary-rgb', `${r}, ${g}, ${b}`);
    root.setProperty('--bt-primary-2', second);
    root.setProperty('--bt-primary-light', light);
    root.setProperty('--bt-on-primary', lum > 0.45 ? '#2a2118' : '#ffffff');
  }

  private static rgb(hex: string): [number, number, number] {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  private static hex([r, g, b]: [number, number, number]): string {
    return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  }

  private static hsl(r: number, g: number, b: number): [number, number, number] {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) { return [0, 0, l]; }
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    return [h, s, l];
  }

  private static fromHsl(h: number, s: number, l: number): [number, number, number] {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }
}
