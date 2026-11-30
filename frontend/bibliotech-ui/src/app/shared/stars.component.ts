import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

/** Cinci stele: doar afisare (permite jumatati) sau editabile, cu hover. */
@Component({
  selector: 'app-stars',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <span class="stars-wrap" [class.editable]="editable" [style.cursor]="editable ? 'pointer' : 'default'" [attr.aria-label]="value + ' din 5 stele'">
      @for (i of [1, 2, 3, 4, 5]; track i) {
        <i class="bi" [class]="icon(i)" [style.fontSize]="size" style="color:#f59e0b;margin-right:2px"
           [class.pop]="popped === i" (animationend)="popped = 0" (click)="pick(i)" (mouseenter)="hover = editable ? i : 0" (mouseleave)="hover = 0"></i>
      }
    </span>
  `,
})
export class StarsComponent {
  @Input() value = 0;
  @Input() editable = false;
  @Input() size = '1.1rem';
  @Output() valueChange = new EventEmitter<number>();
  hover = 0;
  popped = 0;

  icon(i: number): string {
    const v = this.hover || this.value;
    if (v >= i - 0.25) { return 'bi-star-fill'; }
    if (v >= i - 0.75) { return 'bi-star-half'; }
    return 'bi-star';
  }

  pick(i: number): void {
    if (this.editable) {
      this.value = i;
      this.popped = i;
      this.valueChange.emit(i);
    }
  }
}
