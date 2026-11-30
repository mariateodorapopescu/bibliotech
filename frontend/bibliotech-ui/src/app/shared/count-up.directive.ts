import { Directive, ElementRef, Input, NgZone, OnChanges, OnDestroy } from '@angular/core';

/**
 * Numara de la 0 la valoarea data, cand elementul ajunge in ecran. Scrie direct in DOM
 * (nu prin change detection), iar cu "reduce motion" afiseaza direct valoarea finala.
 * Valoarea null se afiseaza ca "—".
 */
@Directive({ selector: '[appCountUp]' })
export class CountUpDirective implements OnChanges, OnDestroy {
  @Input('appCountUp') value: number | null = null;
  @Input() countSuffix = '';
  @Input() countDuration = 1100;

  private frame = 0;
  private observer: IntersectionObserver | null = null;

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngOnChanges(): void {
    this.stop();
    const target = this.value;
    if (target === null || target === undefined) {
      this.host.nativeElement.textContent = '—';
      return;
    }
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm || typeof IntersectionObserver === 'undefined') {
      this.write(target);
      return;
    }
    this.write(0);
    this.zone.runOutsideAngular(() => {
      this.observer = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) {
          this.observer?.disconnect();
          this.observer = null;
          this.run(target);
        }
      }, { threshold: 0.4 });
      this.observer.observe(this.host.nativeElement);
    });
  }

  ngOnDestroy(): void {
    this.stop();
  }

  private run(target: number): void {
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / this.countDuration);
      this.write(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) { this.frame = requestAnimationFrame(tick); }
    };
    this.frame = requestAnimationFrame(tick);
  }

  private write(v: number): void {
    this.host.nativeElement.textContent = Math.round(v).toLocaleString('ro-RO') + this.countSuffix;
  }

  private stop(): void {
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    this.observer = null;
  }
}
