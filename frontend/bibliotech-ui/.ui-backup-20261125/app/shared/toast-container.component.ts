import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ToastService } from '../core/toast.service';
import { AsyncPipe } from '@angular/common';

@Component({
  selector: 'app-toast-container',
  imports: [AsyncPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="toast-stack">
      @for (t of toasts.toasts$ | async; track t.id) {
        <div class="toast-item" [class]="'toast-item toast-' + t.kind" (click)="toasts.dismiss(t.id)">
          <i class="bi" [class]="t.kind === 'success' ? 'bi-check-circle-fill' : t.kind === 'danger' ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill'"></i>
          <span>{{ t.text }}</span>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  constructor(public toasts: ToastService) {}
}
