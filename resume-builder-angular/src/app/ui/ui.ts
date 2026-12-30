/* Shared UI primitives. */
import { A11yModule } from "@angular/cdk/a11y";
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  computed,
  inject,
  input,
  output,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import { cx } from "../core/utils";
import { IconComponent } from "./icon.component";

/* ---------------- button ---------------- */

type Tone = "primary" | "secondary" | "ghost" | "danger" | "outline-brand";
type Size = "sm" | "md" | "lg";

const TONE: Record<Tone, string> = {
  primary: "bg-brand-600 text-white border border-brand-600 hover:bg-brand-700 hover:border-brand-700 shadow-[0_1px_2px_rgba(16,24,40,0.08)]",
  secondary: "bg-white text-ink-700 border border-line hover:bg-line-soft hover:text-ink-900",
  "outline-brand": "bg-white text-brand-600 border border-brand-600 hover:bg-brand-50",
  ghost: "bg-transparent text-ink-600 border border-transparent hover:bg-line-soft hover:text-ink-900",
  danger: "bg-danger text-white border border-danger hover:bg-red-700 hover:border-red-700",
};

const SIZE: Record<Size, string> = {
  sm: "h-9 px-3 text-[13px] gap-1",
  md: "h-10 px-4 text-sm gap-1",
  lg: "h-11 px-6 text-sm gap-2",
};

@Directive({ selector: "button[appBtn], a[appBtn]", host: { "[class]": "classes()" } })
export class ButtonDirective {
  readonly tone = input<Tone>("secondary");
  readonly size = input<Size>("md");
  readonly classes = computed(() =>
    cx(
      "press inline-flex items-center justify-center rounded-[6px] font-display font-medium whitespace-nowrap",
      "disabled:pointer-events-none disabled:opacity-45",
      TONE[this.tone()],
      SIZE[this.size()],
    ),
  );
}

/* ---------------- form controls ---------------- */

export const CONTROL =
  "w-full rounded-[6px] border bg-white px-3 text-sm text-ink-900 transition-colors duration-[120ms] " +
  "placeholder:text-ink-400 hover:border-ink-300 focus:border-brand-500 focus:outline-none " +
  "focus:ring-2 focus:ring-brand-600/25 disabled:bg-line-soft disabled:text-ink-400";

@Directive({
  selector: "input[appInput], select[appInput], textarea[appInput]",
  host: { "[class]": "classes()", "[attr.aria-invalid]": "invalid() || null" },
})
export class InputDirective {
  private readonly tag = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName;
  readonly invalid = input(false);
  readonly classes = computed(() =>
    cx(
      CONTROL,
      this.tag === "TEXTAREA" ? "resize-y py-2 leading-relaxed" : "h-10",
      this.tag === "SELECT" && "appearance-auto",
      this.invalid() ? "border-danger" : "border-line",
    ),
  );
}

@Component({
  selector: "app-field",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "flex min-w-0 flex-col gap-1" },
  template: `
    <label [attr.for]="forId() || null" class="font-display text-[13px] font-medium text-ink-800">
      {{ label() }}
      @if (required()) { <span class="ml-0.5 text-danger" aria-hidden="true">*</span> }
    </label>
    <ng-content />
    @if (error()) {
      <p class="text-xs text-danger">{{ error() }}</p>
    } @else if (hint()) {
      <p class="text-xs text-ink-500">{{ hint() }}</p>
    }
  `,
})
export class FieldComponent {
  readonly label = input.required<string>();
  readonly required = input(false);
  readonly hint = input<string | undefined>("");
  readonly error = input<string | undefined>("");
  readonly forId = input("");
}

@Component({
  selector: "app-search",
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "relative block" },
  template: `
    <app-icon name="search" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
    <input #box type="search" [value]="value()" (input)="valueChange.emit(box.value)"
      [placeholder]="placeholder()" [attr.aria-label]="label() || placeholder()" [class]="classes" />
  `,
})
export class SearchComponent {
  readonly value = input("");
  readonly placeholder = input("Search");
  readonly label = input("");
  readonly valueChange = output<string>();
  readonly classes = cx(CONTROL, "h-10 border-line pl-9");
}

/* ---------------- display ---------------- */

const PILL: Record<string, string> = {
  Submitted: "bg-success-bg text-success-fg",
  Ready: "bg-brand-50 text-brand-700",
  Draft: "bg-line-soft text-ink-600",
  Archived: "bg-warn-bg text-warn-fg",
  Active: "bg-success-bg text-success-fg",
  Inactive: "bg-line-soft text-ink-600",
};

@Component({
  selector: "app-status-pill",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="classes()">{{ status() }}</span>`,
})
export class StatusPillComponent {
  readonly status = input.required<string>();
  readonly classes = computed(() =>
    cx(
      "inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 font-display text-xs font-medium",
      PILL[this.status()] ?? "bg-line-soft text-ink-600",
    ),
  );
}

@Component({
  selector: "app-empty-state",
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "animate-fade flex flex-col items-center justify-center gap-3 px-6 py-16 text-center" },
  template: `
    <app-icon name="doc" [size]="64" [stroke]="0.8" class="text-ink-300" />
    <p class="font-display text-base font-medium text-ink-700">{{ title() }}</p>
    @if (detail()) { <p class="max-w-sm text-sm text-ink-500">{{ detail() }}</p> }
    <div class="mt-2 empty:hidden"><ng-content /></div>
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly detail = input("");
}

@Component({
  selector: "app-page-header",
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "no-print block border-b border-line bg-white px-5 py-4" },
  template: `
    <div class="flex flex-wrap items-start gap-4">
      @if (backHref()) {
        <a [routerLink]="backHref()" aria-label="Go back"
          class="press mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-ink-600 hover:bg-line-soft">
          <app-icon name="chevron-left" />
        </a>
      }
      <div class="min-w-[180px] flex-1">
        <h1 class="font-display text-xl font-semibold tracking-[-0.02em] text-ink-900">{{ heading() }}</h1>
        @if (subtitle()) { <p class="mt-1 text-sm text-ink-500">{{ subtitle() }}</p> }
      </div>
      <div class="flex min-w-0 flex-wrap items-center gap-2 empty:hidden sm:shrink-0"><ng-content /></div>
    </div>
  `,
})
export class PageHeaderComponent {
  readonly heading = input.required<string>();
  readonly subtitle = input("");
  readonly backHref = input("");
}

/* ---------------- modal ---------------- */

@Component({
  selector: "app-modal",
  imports: [A11yModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { "(document:keydown.escape)": "open() && closed.emit()" },
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="animate-fade absolute inset-0 bg-ink-900/45 backdrop-blur-[2px]" (click)="closed.emit()" aria-hidden="true"></div>
        <div role="dialog" aria-modal="true" [attr.aria-label]="heading()" cdkTrapFocus cdkTrapFocusAutoCapture
          [class]="'animate-slide-up relative w-full rounded-[12px] bg-white shadow-pop ' + (extraWide() ? 'max-w-2xl' : wide() ? 'max-w-xl' : 'max-w-md')">
          <div class="flex items-start gap-4 p-6 pb-4">
            @if (danger()) {
              <span class="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
                <app-icon name="trash" [size]="20" />
              </span>
            }
            <div class="min-w-0 flex-1">
              <h2 class="font-display text-base font-semibold text-ink-900">{{ heading() }}</h2>
              @if (description()) { <p class="mt-1 text-sm text-ink-600">{{ description() }}</p> }
            </div>
            <button type="button" aria-label="Close dialog" (click)="closed.emit()"
              class="press inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-ink-500 hover:bg-line-soft">
              <app-icon name="close" />
            </button>
          </div>
          <div class="max-h-[60vh] overflow-y-auto px-6 pb-2"><ng-content /></div>
          <div class="flex items-center justify-end gap-2 border-t border-line px-6 py-4">
            <ng-content select="[modal-footer]" />
          </div>
        </div>
      </div>
    }
  `,
})
export class ModalComponent {
  readonly open = input(false);
  readonly heading = input("");
  readonly description = input<string | undefined>("");
  readonly danger = input(false);
  readonly wide = input(false);
  readonly extraWide = input(false);
  readonly closed = output<void>();
}

/* ---------------- popover ----------------
   Place inside a `relative` wrapper together with its trigger:
   clicks inside that wrapper do not count as "outside". */

@Component({
  selector: "app-popover",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    "(document:mousedown)": "outside($event)",
    "(document:keydown.escape)": "open() && closed.emit()",
  },
  template: `
    @if (open()) {
      <div [class]="classes()"><ng-content /></div>
    }
  `,
})
export class PopoverComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly open = input(false);
  readonly alignRight = input(false);
  readonly panelClass = input("");
  readonly closed = output<void>();
  readonly classes = computed(() =>
    cx(
      "animate-slide-up absolute top-[calc(100%+8px)] z-40 rounded-[8px] border border-line bg-white shadow-pop",
      this.alignRight() ? "right-0" : "left-0",
      this.panelClass(),
    ),
  );

  outside(event: Event): void {
    if (!this.open()) return;
    const wrapper = this.host.nativeElement.parentElement;
    if (wrapper && !wrapper.contains(event.target as Node)) this.closed.emit();
  }
}

export const UI = [
  ButtonDirective,
  InputDirective,
  FieldComponent,
  SearchComponent,
  StatusPillComponent,
  EmptyStateComponent,
  PageHeaderComponent,
  ModalComponent,
  PopoverComponent,
  IconComponent,
] as const;
