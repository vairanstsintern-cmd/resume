import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { StoreService } from "../core/store.service";
import { SKILL_CATEGORIES } from "../core/types";
import { matches, normalizeKey } from "../core/utils";
import { UI } from "../ui/ui";

@Component({
  selector: "app-skill-master",
  imports: [...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header heading="Skill master" subtitle="One reusable list behind every resume. Duplicate names are never created.">
      <button appBtn tone="primary" type="button" (click)="openModal('')"><app-icon name="plus" />Add skill</button>
    </app-page-header>

    <div class="px-4 py-8 md:px-8">
      <div class="rounded-[8px] border border-line bg-white shadow-card">
        <div class="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <app-search class="w-full sm:max-w-[320px]" [value]="query()" (valueChange)="query.set($event)" placeholder="Search skill or category" />
          <select appInput class="sm:ml-auto sm:!w-[260px]" aria-label="Filter by category" #cat (change)="category.set(cat.value)">
            <option value="all">All categories ({{ store.skills().length }})</option>
            @for (c of usedCategories(); track c.name) { <option [value]="c.name" [selected]="c.name === category()">{{ c.name }} ({{ c.count }})</option> }
          </select>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[760px] text-left text-[13px]">
            <thead><tr class="bg-line-soft">
              <th class="py-2.5 pl-6 pr-4 font-medium">Skill</th><th class="px-4 font-medium">Category</th>
              <th class="px-4 font-medium">Description</th><th class="px-4 font-medium">Used on</th><th class="pr-6 text-right font-medium">Status</th>
            </tr></thead>
            <tbody>
              @for (s of rows(); track s.id) {
                <tr class="border-b border-line hover:bg-brand-50/40">
                  <td class="py-2.5 pl-6 pr-4 font-display text-sm font-medium text-ink-900">{{ s.name }}</td>
                  <td class="px-4"><span class="rounded-full bg-line-soft px-2.5 py-1 text-xs">{{ s.category }}</span></td>
                  <td class="px-4">{{ s.description || '—' }}</td>
                  <td class="px-4">{{ s.used }} {{ s.used === 1 ? 'resume' : 'resumes' }}</td>
                  <td class="pr-6 text-right"><app-status-pill [status]="s.status" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (rows().length === 0) {
          <app-empty-state title="No skills match">
            <button appBtn type="button" (click)="openModal(query().trim())">Add a skill</button>
          </app-empty-state>
        }
        <p class="border-t border-line px-4 py-3 text-[13px] text-ink-600">{{ rows().length }} of {{ store.skills().length }} skills</p>
      </div>
    </div>

    <app-modal [open]="open()" heading="Add a skill" description="Available immediately in every resume builder." (closed)="open.set(false)">
      <div class="grid gap-4 pb-4">
        <app-field label="Skill name" [required]="true" forId="skill-name" [error]="duplicate() ? 'That skill already exists.' : ''">
          <input appInput id="skill-name" cdkFocusInitial #n [value]="name()" [invalid]="duplicate()" (input)="name.set(n.value)" placeholder="e.g. Svelte" />
        </app-field>
        <app-field label="Category" [required]="true" forId="skill-category">
          <select appInput id="skill-category" #c (change)="newCategory.set(c.value)">
            @for (o of categories; track o) { <option [value]="o" [selected]="o === newCategory()">{{ o }}</option> }
          </select>
        </app-field>
      </div>
      <ng-container modal-footer>
        <button appBtn type="button" (click)="open.set(false)">Cancel</button>
        <button appBtn tone="primary" type="button" [disabled]="!name().trim() || duplicate()" (click)="save()">Add skill</button>
      </ng-container>
    </app-modal>
  `,
})
export class SkillMasterComponent {
  readonly store = inject(StoreService);
  readonly categories = SKILL_CATEGORIES;
  readonly query = signal("");
  readonly category = signal("all");
  readonly open = signal(false);
  readonly name = signal("");
  readonly newCategory = signal<string>(SKILL_CATEGORIES[0]);

  private readonly usage = computed(() => {
    const counts = new Map<string, number>();
    for (const r of this.store.resumes())
      for (const g of r.skillGroups)
        for (const s of g.skills) counts.set(normalizeKey(s), (counts.get(normalizeKey(s)) ?? 0) + 1);
    return counts;
  });
  readonly usedCategories = computed(() => {
    const counts = new Map<string, number>();
    for (const s of this.store.skills()) counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    return Array.from(counts, ([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
  });
  readonly rows = computed(() =>
    this.store
      .skills()
      .filter((s) => !s.name.startsWith("__placeholder") && matches(`${s.name} ${s.category} ${s.description}`, this.query()) && (this.category() === "all" || s.category === this.category()))
      .map((s) => ({ ...s, used: this.usage().get(normalizeKey(s.name)) ?? 0 })),
  );
  readonly duplicate = computed(() => {
    const key = normalizeKey(this.name());
    return !!key && this.store.skills().some((s) => normalizeKey(s.name) === key);
  });

  openModal(name: string): void {
    this.name.set(name);
    this.open.set(true);
  }
  save(): void {
    if (!this.name().trim() || this.duplicate()) return;
    const { skill } = this.store.createSkill(this.name(), this.newCategory());
    this.store.notify("success", "Skill created", `${skill.name} is available in every resume builder.`);
    this.open.set(false);
  }
}
