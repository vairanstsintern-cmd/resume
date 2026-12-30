import { NgTemplateOutlet } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import type { Resume, ResumeTemplate, SectionKey } from "../core/types";
import { experienceText } from "../core/utils";

export interface EchoSignal {
  key: SectionKey;
  /** Increments on every edit so the same section can flash twice. */
  nonce: number;
}

/** Flashes a section whenever the editor changes it. */
@Component({
  selector: "app-echo",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "relative block" },
  template: `
    @if (echo()?.key === key()) {
      @for (n of [echo()!.nonce]; track n) {
        <span aria-hidden="true" class="animate-rail absolute -left-[6px] top-0 h-full w-[3px] rounded-full bg-brand-600"></span>
        <span aria-hidden="true" class="animate-echo pointer-events-none absolute -inset-x-1 -inset-y-0.5 rounded"></span>
      }
    }
    <div class="relative"><ng-content /></div>
  `,
})
export class EchoComponent {
  readonly key = input.required<SectionKey>();
  readonly echo = input<EchoSignal | null>(null);
}

/* The resume document. Design comes from the template's layout,
   content from the resume. */
@Component({
  selector: "app-resume-document",
  imports: [EchoComponent, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "block" },
  templateUrl: "./resume-document.component.html",
})
export class ResumeDocumentComponent {
  readonly resume = input.required<Resume>();
  readonly template = input.required<ResumeTemplate>();
  readonly clientName = input("");
  readonly echo = input<EchoSignal | null>(null);
  readonly scale = input(1);

  readonly order = computed(() => this.resume().sections.filter((s) => s.visible).map((s) => s.key));
  readonly hasEmployee = computed(() => this.order().includes("employee"));
  readonly blocks = computed(() => this.order().filter((k) => k !== "employee"));
  readonly skillGroups = computed(() => this.resume().skillGroups.filter((g) => g.skills.length > 0));
  readonly summary = computed(() => this.resume().summaryBlocks.filter((b) => b.text.trim()));
  readonly projects = computed(() =>
    this.resume().projects.map((p) => ({ ...p, bullets: p.responsibilities.filter((r) => r.text.trim()) })),
  );
  readonly experience = computed(() => experienceText(this.resume()));
  readonly identity = computed(() => [
    { label: "Name:", value: this.resume().employeeName || "—", bold: true },
    { label: "Qualification", value: this.resume().qualification || "—", bold: false },
    { label: "Designation:", value: this.resume().designation || "—", bold: false },
    { label: "Experience:", value: this.experience(), bold: false },
  ]);
  readonly isEmpty = computed(() => this.blocks().length === 0 && !this.hasEmployee());

  details(x: { company: string; location: string; period: string }, separator: string): string {
    return [x.company, x.location, x.period].filter(Boolean).join(separator);
  }
  stack(p: { technologies: string[]; database: string }): string {
    return [...p.technologies, p.database].filter(Boolean).join(" · ");
  }
  pad(n: number): string {
    return String(n).padStart(2, "0");
  }
}
