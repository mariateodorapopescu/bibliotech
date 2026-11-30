import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface Toast {
  id: number;
  kind: 'success' | 'danger' | 'info';
  text: string;
}

/** Notificari mici care apar in coltul din dreapta-jos si dispar singure. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly subject = new BehaviorSubject<Toast[]>([]);
  readonly toasts$ = this.subject.asObservable();

  success(text: string): void { this.push('success', text); }
  error(text: string): void { this.push('danger', text); }
  info(text: string): void { this.push('info', text); }

  dismiss(id: number): void {
    this.subject.next(this.subject.value.filter(t => t.id !== id));
  }

  private push(kind: Toast['kind'], text: string): void {
    const toast: Toast = { id: this.nextId++, kind, text };
    this.subject.next([...this.subject.value, toast]);
    setTimeout(() => this.dismiss(toast.id), 4500);
  }
}
