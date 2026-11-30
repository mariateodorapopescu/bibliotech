import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AccentService } from '../core/accent.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';

/** Alegerea culorii de accent: culori gata facute + orice culoare din selector. */
@Component({
  selector: 'app-accent-picker',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="d-flex flex-wrap gap-2 mb-2">
      @for (p of presets; track p.color) {
        <button type="button" class="swatch" [class.on]="accent.color === p.color" [style.background]="p.color"
                [title]="p.name" [attr.aria-label]="p.name" (click)="choose(p.color)"></button>
      }
      <label class="swatch swatch-custom" title="Altă culoare">
        <i class="bi bi-eyedropper"></i>
        <input type="color" [value]="accent.color" (input)="accent.preview($any($event.target).value)" (change)="choose($any($event.target).value)" />
      </label>
    </div>
    <button type="button" class="btn btn-sm btn-soft" (click)="choose(null)"><i class="bi bi-arrow-counterclockwise"></i> Culoarea implicită</button>
  `,
})
export class AccentPickerComponent {
  presets = AccentService.PRESETS;

  constructor(public accent: AccentService, private auth: AuthService, private toasts: ToastService) {}

  choose(color: string | null): void {
    if (!this.auth.user) {
      this.accent.saveLocal(color);
      return;
    }
    this.accent.save(color).subscribe({
      next: u => { this.auth.setUser(u); this.toasts.success('Culoarea a fost salvată.'); },
      error: () => this.toasts.error('Nu am putut salva culoarea.'),
    });
  }
}
