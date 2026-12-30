import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import { IconComponent } from "../ui/icon.component";

export const BUILDER_STEPS = [
  { id: 1, label: "Basic Information" },
  { id: 2, label: "Skills & Summary" },
  { id: 3, label: "Project Details" },
  { id: 4, label: "Preview" },
];

@Component({
  selector: "app-stepper",
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "block" },
  template: `
    <nav aria-label="Resume builder progress">
      <ol class="mx-auto flex w-max items-center">
        @for (s of steps; track s.id; let last = $last) {
          <li class="flex shrink-0 items-center">
            <button type="button" [disabled]="s.id > furthest()" (click)="picked.emit(s.id)" [attr.aria-current]="s.id === current() ? 'step' : null"
              [class]="'press flex items-center gap-2 rounded-full border py-1.5 pl-4 pr-2 ' + (s.id === current() ? 'border-brand-600 bg-white text-brand-700' : 'border-transparent text-ink-500 disabled:text-ink-400')">
              <span class="whitespace-nowrap font-display text-[13px] font-medium">{{ s.label }}</span>
              <span [class]="'flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold ' + (s.id === current() ? 'border-brand-600 bg-brand-600 text-white' : s.id < current() ? 'border-success-line bg-success-bg text-success-fg' : 'border-line bg-white')">
                @if (s.id < current()) { <app-icon name="check" [size]="12" [stroke]="2.6" /> } @else { {{ s.id }} }
              </span>
            </button>
            @if (!last) { <span [class]="'mx-1 hidden h-px w-8 sm:block lg:w-14 ' + (s.id < current() ? 'bg-brand-500' : 'bg-line')"></span> }
          </li>
        }
      </ol>
    </nav>
  `,
})
export class StepperComponent {
  readonly steps = BUILDER_STEPS;
  readonly current = input.required<number>();
  readonly furthest = input.required<number>();
  readonly picked = output<number>();
}
