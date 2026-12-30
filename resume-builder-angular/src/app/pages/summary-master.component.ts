import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { StoreService } from "../core/store.service";
import { matches, normalizeKey } from "../core/utils";
import { UI } from "../ui/ui";

const EMPTY = { label: "", role: "", bullets: "" };

@Component({
  selector: "app-summary-master",
  imports: [...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header heading="Professional summaries" subtitle="Reusable summary blocks recruiters drag into a resume.">
      <button appBtn tone="primary" type="button" (click)="openModal('')"><app-icon name="plus" />Add summary</button>
    </app-page-header>

    <div class="mx-auto flex max-w-[1180px] flex-col gap-4 px-4 py-8 md:px-8">
      <app-search class="max-w-[400px]" [value]="query()" (valueChange)="query.set($event)" placeholder="Search summary, role or wording" />
      <div class="grid gap-4 lg:grid-cols-2">
        @for (s of rows(); track s.id) {
          <article class="animate-rise rounded-[8px] border border-line bg-white p-6 shadow-card">
            <h2 class="font-display text-sm font-semibold text-ink-900">{{ s.label }}</h2>
            <p class="mb-3 text-xs text-ink-500">{{ s.role }} · {{ s.bullets.length }} points · used on {{ s.used }} {{ s.used === 1 ? 'resume' : 'resumes' }}</p>
            <ul class="ml-4 list-disc space-y-1.5 text-[13px] leading-relaxed">
              @for (b of s.bullets; track $index) { <li>{{ b }}</li> }
            </ul>
          </article>
        }
      </div>
      @if (rows().length === 0) {
        <app-empty-state class="rounded-[8px] border border-line bg-white" title="No summaries found">
          <button appBtn type="button" (click)="openModal(query().trim())">Add a summary</button>
        </app-empty-state>
      }
    </div>

    <app-modal [open]="open()" [wide]="true" heading="Add a summary" description="Available to every resume builder once saved." (closed)="open.set(false)">
      <div class="grid gap-4 pb-4">
        <app-field label="Label" [required]="true" forId="sm-label" [error]="duplicate() ? 'That label already exists.' : ''">
          <input appInput id="sm-label" cdkFocusInitial #l [value]="form().label" [invalid]="duplicate()" (input)="set('label', l.value)" />
        </app-field>
        <app-field label="Role" forId="sm-role"><input appInput id="sm-role" #r [value]="form().role" (input)="set('role', r.value)" /></app-field>
        <app-field label="Points" [required]="true" hint="One per line" forId="sm-bullets">
          <textarea appInput id="sm-bullets" rows="6" #b [value]="form().bullets" (input)="set('bullets', b.value)"></textarea>
        </app-field>
      </div>
      <ng-container modal-footer>
        <button appBtn type="button" (click)="open.set(false)">Cancel</button>
        <button appBtn tone="primary" type="button" [disabled]="!form().label.trim() || !form().bullets.trim() || duplicate()" (click)="save()">Add summary</button>
      </ng-container>
    </app-modal>
  `,
})
export class SummaryMasterComponent {
  private readonly store = inject(StoreService);
  readonly query = signal("");
  readonly open = signal(false);
  readonly form = signal(EMPTY);
  readonly rows = computed(() => {
    const usage = new Map<string, number>();
    for (const r of this.store.resumes())
      for (const id of new Set(r.summaryBlocks.map((b) => b.sourceId)))
        if (id) usage.set(id, (usage.get(id) ?? 0) + 1);
    return this.store
      .summaries()
      .filter((s) => matches(`${s.label} ${s.role} ${s.bullets.join(" ")}`, this.query()))
      .map((s) => ({ ...s, used: usage.get(s.id) ?? 0 }));
  });
  readonly duplicate = computed(() => {
    const key = normalizeKey(this.form().label);
    return !!key && this.store.summaries().some((s) => normalizeKey(s.label) === key);
  });

  set(field: keyof typeof EMPTY, value: string): void {
    this.form.update((f) => ({ ...f, [field]: value }));
  }
  openModal(label: string): void {
    this.form.set({ ...EMPTY, label });
    this.open.set(true);
  }
  save(): void {
    const f = this.form();
    const bullets = f.bullets.split("\n").map((b) => b.trim()).filter(Boolean);
    if (!f.label.trim() || !bullets.length) return;
    const created = this.store.createSummary(f.label, f.role, bullets);
    this.store.notify("success", "Summary created", `${created.label} is reusable across every resume.`);
    this.open.set(false);
  }
}
