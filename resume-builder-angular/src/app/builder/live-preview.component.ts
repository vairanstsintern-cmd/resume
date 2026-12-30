import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from "@angular/cdk/drag-drop";
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender,
  computed, inject, input, output, signal, viewChild,
} from "@angular/core";
import { DEFAULT_SECTIONS, Resume, ResumeSection, ResumeTemplate } from "../core/types";
import { move } from "../core/utils";
import { UI } from "../ui/ui";
import { EchoSignal, ResumeDocumentComponent } from "./resume-document.component";

/** US Letter at 96dpi. */
const PAGE_W = 816;

@Component({
  selector: "app-live-preview",
  imports: [CdkDrag, CdkDragHandle, CdkDropList, ResumeDocumentComponent, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "block min-w-0" },
  template: `
    <div [class]="'flex min-h-0 flex-col overflow-hidden rounded-[8px] border border-line bg-white shadow-card ' + (full() ? '' : 'lg:sticky lg:top-[88px] lg:max-h-[calc(100vh-112px)]')">
      <div class="no-print flex shrink-0 flex-wrap items-center gap-3 border-b border-line bg-line-soft/70 px-4 py-2.5">
        <span class="font-display text-[13px] font-semibold text-ink-900">Live preview</span>
        <span class="text-xs text-ink-500">{{ template().name }} v{{ template().version }}</span>
        <div class="ml-auto flex items-center gap-2">
          @for (z of zooms; track z.label) {
            <button type="button" (click)="mode.set(z.value)" [attr.aria-pressed]="mode() === z.value"
              [class]="'rounded-[4px] px-2 py-1 text-[11px] font-medium ' + (mode() === z.value ? 'bg-brand-50 text-brand-700' : 'text-ink-500')">{{ z.label }}</button>
          }
          <button appBtn size="sm" type="button" (click)="arranging.set(true)">
            <app-icon name="layers" [size]="14" />Sections {{ visibleCount() }}/{{ resume().sections.length }}
          </button>
        </div>
      </div>
      <div #area [class]="'min-h-0 flex-1 overflow-auto bg-canvas ' + (full() ? 'p-8' : 'p-4')">
        <div class="print-page mx-auto max-w-full bg-white shadow-raised ring-1 ring-line" [style.width.px]="pageWidth()">
          <app-resume-document [resume]="resume()" [template]="template()" [clientName]="clientName()" [echo]="echo()" [scale]="zoom() / 100" />
        </div>
      </div>
    </div>

    <app-modal [open]="arranging()" heading="Arrange sections" description="Order and visibility apply to the preview and the download." (closed)="arranging.set(false)">
      <div cdkDropList (cdkDropListDropped)="drop($event)" class="flex flex-col gap-1.5 pb-2">
        @for (s of resume().sections; track s.key; let i = $index) {
          <div cdkDrag [class]="'flex items-center gap-2 rounded-[6px] border px-2 py-2 ' + (s.visible ? 'border-line bg-white' : 'border-dashed border-line bg-line-soft')">
            <button type="button" cdkDragHandle class="cursor-grab text-ink-300" [attr.aria-label]="'Reorder ' + s.label + ' (arrow keys)'"
              (keydown.arrowup)="$event.preventDefault(); reorder(i, i - 1)" (keydown.arrowdown)="$event.preventDefault(); reorder(i, i + 1)">
              <app-icon name="grip" [size]="14" />
            </button>
            <span class="min-w-0 flex-1">
              <span class="block font-display text-[13px] font-medium text-ink-900">{{ s.label }}</span>
              <span class="block text-[11px] text-ink-500">{{ count(s) }}</span>
            </span>
            <button type="button" role="switch" [attr.aria-checked]="s.visible" [attr.aria-label]="(s.visible ? 'Hide ' : 'Show ') + s.label" (click)="toggle(s)"
              [class]="'press relative inline-flex h-5 w-9 shrink-0 items-center rounded-full ' + (s.visible ? 'bg-brand-600' : 'bg-ink-300')">
              <span [class]="'absolute size-4 rounded-full bg-white transition-transform ' + (s.visible ? 'translate-x-[18px]' : 'translate-x-0.5')"></span>
            </button>
          </div>
        }
      </div>
      <ng-container modal-footer>
        <button appBtn tone="ghost" size="sm" type="button" (click)="resetOrder()"><app-icon name="refresh" [size]="14" />Reset order</button>
        <button appBtn tone="primary" size="sm" type="button" (click)="arranging.set(false)">Done</button>
      </ng-container>
    </app-modal>
  `,
})
export class LivePreviewComponent {
  readonly resume = input.required<Resume>();
  readonly template = input.required<ResumeTemplate>();
  readonly clientName = input("");
  readonly echo = input<EchoSignal | null>(null);
  readonly full = input(false);
  readonly patch = output<Partial<Resume>>();

  private readonly area = viewChild.required<ElementRef<HTMLDivElement>>("area");
  readonly mode = signal<"fit" | 85 | 100>("fit");
  readonly arranging = signal(false);
  private readonly fitScale = signal(0.85);
  readonly zooms = [
    { value: "fit" as const, label: "Fit" },
    { value: 85 as const, label: "85%" },
    { value: 100 as const, label: "100%" },
  ];
  readonly zoom = computed(() => {
    const mode = this.mode();
    return mode === "fit" ? Math.round(this.fitScale() * 100) : mode;
  });
  readonly pageWidth = computed(() => (PAGE_W * this.zoom()) / 100);
  readonly visibleCount = computed(() => this.resume().sections.filter((s) => s.visible).length);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.area().nativeElement;
      const observer = new ResizeObserver(() =>
        this.fitScale.set(Math.min(1, Math.max(0.45, (el.clientWidth - 32) / PAGE_W))),
      );
      observer.observe(el);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  count(s: ResumeSection): string {
    const r = this.resume();
    switch (s.key) {
      case "summary": return `${r.summaryBlocks.length} points`;
      case "skills": return `${r.skillGroups.reduce((n, g) => n + g.skills.length, 0)} skills`;
      case "projects": return `${r.projects.length} projects`;
      case "experience": return `${r.experience.length} roles`;
      case "certifications": return `${r.certifications.length} items`;
      case "education": return r.education ? "1 entry" : "empty";
      default: return "Name, designation, experience";
    }
  }
  drop(event: CdkDragDrop<unknown>): void {
    this.reorder(event.previousIndex, event.currentIndex);
  }
  reorder(from: number, to: number): void {
    const sections = this.resume().sections;
    if (to < 0 || to >= sections.length || from === to) return;
    this.patch.emit({ sections: move(sections, from, to) });
  }
  toggle(section: ResumeSection): void {
    this.patch.emit({
      sections: this.resume().sections.map((s) => (s.key === section.key ? { ...s, visible: !s.visible } : s)),
    });
  }
  resetOrder(): void {
    this.patch.emit({ sections: DEFAULT_SECTIONS.map((s) => ({ ...s })) });
  }
}
