import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from "@angular/core";
import { StoreService } from "../core/store.service";
import { DatePreset, EXPERIENCE_BANDS } from "../core/utils";
import { UI } from "../ui/ui";

export interface Filters {
  clientIds: string[];
  designations: string[];
  bands: string[];
  statuses: string[];
  datePreset: DatePreset;
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_FILTERS: Filters = {
  clientIds: [], designations: [], bands: [], statuses: [],
  datePreset: "any", dateFrom: "", dateTo: "",
};

export function countActiveFilters(f: Filters): number {
  return f.clientIds.length + f.designations.length + f.bands.length + f.statuses.length + (f.datePreset === "any" ? 0 : 1);
}

type ListKey = "clientIds" | "designations" | "bands" | "statuses";
type Tab = ListKey | "date";

@Component({
  selector: "app-filter-panel",
  imports: [...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "relative block" },
  template: `
    <button appBtn type="button" (click)="toggleOpen()" [attr.aria-expanded]="open()">
      <app-icon name="filter" [size]="15" /> Filters
      @if (activeCount() > 0) {
        <span class="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-semibold text-white">{{ activeCount() }}</span>
      }
    </button>
    <app-popover [open]="open()" [alignRight]="true" panelClass="w-[min(560px,calc(100vw-32px))]" (closed)="open.set(false)">
      <div class="flex min-h-[264px]">
        <div class="w-[180px] shrink-0 border-r border-line py-2">
          @for (t of tabs; track t.id) {
            <button type="button" (click)="selectTab(t.id)"
              [class]="'flex w-full items-center gap-2 border-l-2 px-4 py-2.5 text-left text-[13px] ' + (tab() === t.id ? 'border-brand-600 bg-brand-50 font-medium text-brand-700' : 'border-transparent text-ink-600 hover:bg-line-soft')">
              <span class="flex-1 truncate">{{ t.label }}</span>
              @if (countFor(t.id) > 0) {
                <span class="rounded-full bg-brand-600 px-1.5 text-[10px] font-semibold text-white">{{ countFor(t.id) }}</span>
              }
            </button>
          }
        </div>
        <div class="flex min-w-0 flex-1 flex-col p-4">
          @if (tab() === "date") {
            <div class="flex flex-col gap-1.5">
              @for (p of presets; track p.id) {
                <label class="flex cursor-pointer items-center gap-2 text-sm text-ink-700">
                  <input type="radio" name="date-preset" [checked]="draft().datePreset === p.id" (change)="setDraft({ datePreset: p.id })" class="size-4" />
                  {{ p.label }}
                </label>
              }
            </div>
            @if (draft().datePreset === "custom") {
              <div class="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3">
                <label class="text-xs font-medium text-ink-700">From
                  <input appInput type="date" #from [value]="draft().dateFrom" (input)="setDraft({ dateFrom: from.value })" />
                </label>
                <label class="text-xs font-medium text-ink-700">To
                  <input appInput type="date" #to [value]="draft().dateTo" (input)="setDraft({ dateTo: to.value })" />
                </label>
              </div>
            }
          } @else {
            @if (tab() === "clientIds" || tab() === "designations") {
              <app-search class="mb-3" [value]="query()" (valueChange)="query.set($event)" placeholder="Search" />
            }
            <div class="flex max-h-[196px] flex-col gap-2.5 overflow-y-auto">
              @for (o of options(); track o.value) {
                <label class="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-700">
                  <input type="checkbox" class="size-4" [checked]="isChecked(o.value)" (change)="toggle(o.value)" />
                  {{ o.label }}
                </label>
              } @empty {
                <p class="py-6 text-center text-sm text-ink-500">No matches.</p>
              }
            </div>
          }
        </div>
      </div>
      <div class="flex items-center justify-between gap-2 border-t border-line px-4 py-3">
        <button appBtn tone="ghost" size="sm" type="button" (click)="draft.set(empty)">Clear all</button>
        <div class="flex gap-2">
          <button appBtn size="sm" type="button" (click)="open.set(false)">Cancel</button>
          <button appBtn tone="primary" size="sm" type="button" (click)="submit()">Apply</button>
        </div>
      </div>
    </app-popover>
  `,
})
export class FilterPanelComponent {
  private readonly store = inject(StoreService);
  readonly filters = input.required<Filters>();
  readonly apply = output<Filters>();

  readonly empty = EMPTY_FILTERS;
  readonly open = signal(false);
  readonly tab = signal<Tab>("clientIds");
  readonly draft = signal<Filters>(EMPTY_FILTERS);
  readonly query = signal("");
  readonly activeCount = computed(() => countActiveFilters(this.filters()));

  readonly tabs: { id: Tab; label: string }[] = [
    { id: "clientIds", label: "Client" },
    { id: "designations", label: "Designation" },
    { id: "bands", label: "Experience (Years)" },
    { id: "statuses", label: "Status" },
    { id: "date", label: "Date Submitted" },
  ];
  readonly presets: { id: DatePreset; label: string }[] = [
    { id: "any", label: "Any time" },
    { id: "today", label: "Today" },
    { id: "week", label: "This week" },
    { id: "month", label: "This month" },
    { id: "custom", label: "Custom range" },
  ];

  readonly options = computed(() => {
    let list: { value: string; label: string }[] = [];
    switch (this.tab()) {
      case "clientIds":
        list = this.store.clients().map((c) => ({ value: c.id, label: c.name }));
        break;
      case "designations":
        list = Array.from(new Set(this.store.resumes().map((r) => r.designation))).sort().map((d) => ({ value: d, label: d }));
        break;
      case "bands":
        list = EXPERIENCE_BANDS.map((b) => ({ value: b.id, label: b.label }));
        break;
      case "statuses":
        list = ["Draft", "Ready", "Submitted", "Archived"].map((s) => ({ value: s, label: s }));
        break;
    }
    const q = this.query().trim().toLowerCase();
    return q ? list.filter((o) => o.label.toLowerCase().includes(q)) : list;
  });

  toggleOpen(): void {
    if (!this.open()) {
      this.draft.set(this.filters());
      this.query.set("");
    }
    this.open.update((v) => !v);
  }
  selectTab(tab: Tab): void {
    this.tab.set(tab);
    this.query.set("");
  }
  setDraft(patch: Partial<Filters>): void {
    this.draft.update((d) => ({ ...d, ...patch }));
  }
  countFor(tab: Tab): number {
    const d = this.draft();
    return tab === "date" ? (d.datePreset === "any" ? 0 : 1) : d[tab].length;
  }
  isChecked(value: string): boolean {
    const tab = this.tab();
    return tab !== "date" && this.draft()[tab].includes(value);
  }
  toggle(value: string): void {
    const tab = this.tab();
    if (tab === "date") return;
    const list = this.draft()[tab];
    this.setDraft({ [tab]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] });
  }
  submit(): void {
    this.apply.emit(this.draft());
    this.open.set(false);
  }
}
