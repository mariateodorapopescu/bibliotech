import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { checkPassword, PwResult } from '../core/password-policy';

/** Bara de putere a parolei si lista de cerinte. Parintele blocheaza butonul cu isStrong(). */
@Component({
  selector: 'app-password-strength',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (password) {
      <div class="pw-meter mt-2" aria-live="polite">
        <div class="d-flex gap-1 mb-1">
          @for (i of [0, 1, 2, 3]; track i) {
            <div class="pw-seg flex-fill rounded" [style.background]="i < segments ? color : 'var(--bs-border-color)'"></div>
          }
        </div>
        <div class="small fw-semibold" [style.color]="color">{{ r.label }}</div>
        <ul class="list-unstyled small mb-0 mt-1">
          @for (rule of r.rules; track rule.label) {
            <li [class.text-success]="rule.ok" [class.text-muted]="!rule.ok">
              <i class="bi" [class.bi-check-circle-fill]="rule.ok" [class.bi-circle]="!rule.ok"></i> {{ rule.label }}
            </li>
          }
        </ul>
      </div>
    }
  `,
  styles: ['.pw-seg { height: 6px; transition: background .2s; }'],
})
export class PasswordStrengthComponent {
  @Input() password = '';
  @Input() hints: string[] = [];

  get r(): PwResult { return checkPassword(this.password, this.hints); }
  get segments(): number { return this.r.level === 0 ? 1 : this.r.level; }
  get color(): string {
    return ['#dc3545', '#fd7e14', '#e0a800', '#20a0b5', '#198754'][this.r.level];
  }
}
