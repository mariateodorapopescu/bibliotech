import { Directive, ElementRef, HostListener } from '@angular/core';

/**
 * Inclinare discreta spre cursor (max. ~4 grade). Se dezactiveaza pe ecrane tactile
 * si cand utilizatorul a cerut mai putina miscare in sistem.
 */
@Directive({ selector: '[appTilt]' })
export class TiltDirective {
  private readonly enabled =
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private el: ElementRef<HTMLElement>) {
    if (this.enabled) {
      el.nativeElement.style.transition = 'transform .2s ease-out, box-shadow .2s ease';
    }
  }

  @HostListener('mousemove', ['$event'])
  move(e: MouseEvent): void {
    if (!this.enabled) { return; }
    const r = this.el.nativeElement.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    this.el.nativeElement.style.transform =
      `perspective(900px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translateY(-2px)`;
  }

  @HostListener('mouseleave')
  leave(): void {
    this.el.nativeElement.style.transform = '';
  }
}
