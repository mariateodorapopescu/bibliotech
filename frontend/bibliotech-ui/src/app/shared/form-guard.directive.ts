import { Directive, ElementRef, Input, OnDestroy, OnInit } from '@angular/core';
import { NgForm } from '@angular/forms';

/**
 * Formular cu trimitere mereu activa: daca e invalid, nu trimite, marcheaza campurile,
 * afiseaza un mesaj si muta focusul pe primul camp gresit.
 * `[btFormGuard]="conditie"` blocheaza in plus cat timp conditia e adevarata (ex. parola prea slaba).
 */
@Directive({ selector: 'form[btFormGuard]', standalone: true })
export class FormGuardDirective implements OnInit, OnDestroy {
  @Input() btFormGuard: boolean | '' = '';
  @Input() btFormGuardMessage = 'Verifică câmpurile marcate cu roșu și încearcă din nou.';

  private msg: HTMLElement | null = null;
  private readonly handler = (e: Event) => this.onSubmit(e);

  constructor(private form: NgForm, private host: ElementRef<HTMLFormElement>) {}

  ngOnInit(): void {
    this.host.nativeElement.addEventListener('submit', this.handler, true);
  }

  ngOnDestroy(): void {
    this.host.nativeElement.removeEventListener('submit', this.handler, true);
  }

  private onSubmit(e: Event): void {
    const el = this.host.nativeElement;
    if (!this.form.invalid && !this.btFormGuard) {
      this.clear();
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    this.form.control.markAllAsTouched();
    el.classList.add('was-submitted');
    this.show();
    const bad = el.querySelector<HTMLElement>('input.ng-invalid, select.ng-invalid, textarea.ng-invalid');
    (bad ?? this.msg)?.focus();
  }

  private show(): void {
    if (!this.msg) {
      this.msg = document.createElement('div');
      this.msg.className = 'alert alert-danger py-2 small';
      this.msg.setAttribute('role', 'alert');
      this.msg.tabIndex = -1;
      this.host.nativeElement.prepend(this.msg);
    }
    this.msg.textContent = this.btFormGuardMessage;
  }

  private clear(): void {
    this.msg?.remove();
    this.msg = null;
  }
}
