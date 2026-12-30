/* Editing widgets shared by the builder and the master screens. */
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from "@angular/core";
import { matches, normalizeKey } from "../core/utils";
import { UI } from "../ui/ui";

/** Textarea that grows with its content. Bind the same text to [appAutosize]. */
@Directive({ selector: "textarea[appAutosize]", host: { "(input)": "resize()" } })
export class AutosizeDirective {
  private readonly el = inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement;
  readonly appAutosize = input("");

  constructor() {
    effect(() => {
      this.appAutosize();
      requestAnimationFrame(() => this.resize());
    });
  }

  resize(): void {
    this.el.style.height = "auto";
    this.el.style.height = `${this.el.scrollHeight}px`;
  }
}

/** Searchable multi-select with manual entry, used for technology stacks. */
@Component({
  selector: "app-token-picker",
  imports: [...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "relative block" },
  template: `
    <div class="flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-[6px] border border-line bg-white px-2 py-1.5">
      @for (s of selected(); track s) {
        <span class="inline-flex h-7 items-center gap-1 rounded-[6px] bg-brand-600 px-2 text-xs font-medium text-white">
          {{ s }}
          <button type="button" [attr.aria-label]="'Remove ' + s" (click)="remove(s)"><app-icon name="close" [size]="11" /></button>
        </span>
      }
      <button type="button" (click)="open.set(!open())" [attr.aria-expanded]="open()" class="press flex-1 px-1 text-left text-sm text-ink-400">
        {{ selected().length ? '+ Add' : 'Select technology' }}
      </button>
    </div>
    <app-popover [open]="open()" panelClass="w-full min-w-[260px] p-3" (closed)="open.set(false)">
      <app-search [value]="query()" (valueChange)="query.set($event)" placeholder="Search technology" />
      <div class="mt-3 flex max-h-[216px] flex-col overflow-y-auto">
        @for (o of filtered(); track o) {
          <button type="button" (click)="add(o)" class="press rounded-[6px] px-2 py-2 text-left text-[13px] hover:bg-brand-50">{{ o }}</button>
        } @empty {
          <p class="py-4 text-center text-[13px] text-ink-500">No match.</p>
        }
      </div>
      @if (canCreate()) {
        <button appBtn tone="outline-brand" size="sm" type="button" (click)="add(query())">Add “{{ query().trim() }}”</button>
      }
    </app-popover>
  `,
})
export class TokenPickerComponent {
  readonly options = input.required<string[]>();
  readonly selected = input.required<string[]>();
  readonly selectedChange = output<string[]>();
  readonly open = signal(false);
  readonly query = signal("");

  readonly filtered = computed(() => {
    const chosen = new Set(this.selected().map(normalizeKey));
    return this.options().filter((o) => !chosen.has(normalizeKey(o)) && matches(o, this.query()));
  });
  readonly canCreate = computed(() => {
    const q = normalizeKey(this.query());
    return q.length > 0 && ![...this.options(), ...this.selected()].some((o) => normalizeKey(o) === q);
  });

  add(value: string): void {
    if (!this.selected().some((s) => normalizeKey(s) === normalizeKey(value))) {
      this.selectedChange.emit([...this.selected(), value.trim()]);
    }
    this.query.set("");
  }
  remove(value: string): void {
    this.selectedChange.emit(this.selected().filter((s) => s !== value));
  }
}

export interface ComboItem {
  id: string;
  label: string;
  sub: string;
}

/** Single-select with search, used for employee and client. */
@Component({
  selector: "app-combobox",
  imports: [...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "relative block" },
  template: `
    <button type="button" (click)="toggle()" [attr.aria-expanded]="open()" [attr.aria-label]="label()"
      [class]="'flex h-10 w-full items-center gap-2 rounded-[6px] border bg-white px-3 text-left text-sm ' + (invalid() ? 'border-danger' : 'border-line')">
      <span [class]="'min-w-0 flex-1 truncate ' + (current() ? 'text-ink-900' : 'text-ink-400')">{{ current()?.label ?? label() }}</span>
      <app-icon name="chevron-down" class="text-ink-500" />
    </button>
    <app-popover [open]="open()" panelClass="w-full min-w-[280px] p-3" (closed)="open.set(false)">
      <app-search [value]="query()" (valueChange)="query.set($event)" placeholder="Search" />
      <div class="mt-3 flex max-h-[248px] flex-col overflow-y-auto">
        @for (i of filtered(); track i.id) {
          <button type="button" (click)="pick(i.id)"
            [class]="'press flex flex-col items-start rounded-[6px] px-2 py-2 text-left ' + (i.id === value() ? 'bg-brand-50 text-brand-800' : 'hover:bg-line-soft')">
            <span class="font-display text-[13px] font-medium">{{ i.label }}</span>
            <span class="text-xs text-ink-500">{{ i.sub }}</span>
          </button>
        } @empty {
          <p class="py-6 text-center text-[13px] text-ink-500">No match.</p>
        }
      </div>
    </app-popover>
  `,
})
export class ComboboxComponent {
  readonly label = input.required<string>();
  readonly items = input.required<ComboItem[]>();
  readonly value = input("");
  readonly invalid = input(false);
  readonly picked = output<string>();
  readonly open = signal(false);
  readonly query = signal("");
  readonly current = computed(() => this.items().find((i) => i.id === this.value()));
  readonly filtered = computed(() =>
    this.items().filter((i) => matches(i.label, this.query()) || matches(i.sub, this.query())),
  );

  toggle(): void {
    this.query.set("");
    this.open.update((v) => !v);
  }
  pick(id: string): void {
    this.picked.emit(id);
    this.open.set(false);
  }
}
