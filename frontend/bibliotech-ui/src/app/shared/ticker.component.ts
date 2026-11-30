import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/**
 * Bara care deruleaza singura sub navigatie. Se opreste la hover/focus si are buton de pauza (miscarea automata
 * trebuie sa poata fi oprita); cu „reduce motion” nu se misca deloc si se poate derula cu mouse-ul sau tastatura.
 */
@Component({
  selector: 'app-ticker',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="tk" [class.paused]="paused" role="region" aria-label="Noutăți din catalog" tabindex="0">
      <div class="tk-track" [style.--dur]="duration + 's'">
        @for (copy of [0, 1]; track copy) {
          <div class="tk-set" [attr.aria-hidden]="copy === 1 ? 'true' : null">
            @for (it of items; track $index) {
              <span class="tk-item">{{ it }}</span><span class="tk-sep" aria-hidden="true">✦</span>
            }
          </div>
        }
      </div>
      <button type="button" class="tk-pause" (click)="paused = !paused" [attr.aria-pressed]="paused" [attr.aria-label]="paused ? 'Pornește derularea' : 'Oprește derularea'">
        <i class="bi" [class.bi-pause-fill]="!paused" [class.bi-play-fill]="paused" aria-hidden="true"></i>
      </button>
    </div>
  `,
})
export class TickerComponent {
  @Input() items: string[] = [];
  paused = false;

  get duration(): number {
    return Math.max(30, this.items.reduce((n, t) => n + t.length, 0) * 0.32);
  }
}
