import { Directive, ElementRef, HostListener } from '@angular/core';

/** Efect 3D: elementul se inclina usor spre cursor. */
@Directive({ selector: '[appTilt]' })
export class TiltDirective {
  constructor(private el: ElementRef<HTMLElement>) {
    el.nativeElement.style.transition = 'transform .15s ease-out';
    el.nativeElement.style.willChange = 'transform';
  }

  @HostListener('mousemove', ['$event'])
  move(e: MouseEvent): void {
    const r = this.el.nativeElement.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    this.el.nativeElement.style.transform =
      `perspective(700px) rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg) translateY(-4px) scale(1.02)`;
  }

  @HostListener('mouseleave')
  leave(): void {
    this.el.nativeElement.style.transform = '';
  }
}
