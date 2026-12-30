import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { TokenPickerComponent } from "../builder/inputs";
import { StoreService } from "../core/store.service";
import type { ProjectMaster } from "../core/types";
import { matches } from "../core/utils";
import { UI } from "../ui/ui";

const EMPTY = { title: "", domain: "", database: "", description: "", technologies: [] as string[] };

@Component({
  selector: "app-settings-projects",
  imports: [TokenPickerComponent, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header heading="Projects" subtitle="Master project library. Projects are copied, never shared, when added to a resume." />
    <div class="px-5 py-4">
      <div class="rounded-[8px] border border-line bg-white shadow-card">
        <div class="flex items-center justify-between gap-4 border-b border-line px-6 py-3">
          <app-search class="w-full max-w-xs" [value]="query()" (valueChange)="query.set($event)" placeholder="Search projects…" />
          <button appBtn tone="primary" type="button" (click)="openCreate()"><app-icon name="plus" [size]="14" />Add project</button>
        </div>
        <div class="divide-y divide-line">
          @for (p of rows(); track p.id) {
            <div>
              <div class="flex items-center gap-3 px-6 py-4">
                <button type="button" (click)="toggle(p.id)" [attr.aria-expanded]="!!expanded()[p.id]" class="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <app-icon name="chevron-down" [size]="14" class="text-ink-400" />
                  <span class="min-w-0">
                    <span class="block font-display text-sm font-semibold text-ink-900">{{ p.title }}</span>
                    <span class="block truncate text-xs text-ink-500">{{ p.domain }} · {{ p.technologies.slice(0, 4).join(', ') }}</span>
                  </span>
                </button>
                <span class="rounded-full bg-line-soft px-2 text-[11px]">{{ p.responsibilities.length }} responsibilities</span>
                <button type="button" aria-label="Delete project" (click)="deleteTarget.set(p)" class="text-danger"><app-icon name="trash" [size]="14" /></button>
              </div>
              @if (expanded()[p.id]) {
                <div class="animate-fade space-y-5 border-t border-line bg-canvas px-6 py-5">
                  <div class="grid gap-4 sm:grid-cols-2">
                    <app-field label="Title" [forId]="p.id + '-title'"><input appInput [id]="p.id + '-title'" #t [value]="p.title" (input)="update(p.id, { title: t.value })" /></app-field>
                    <app-field label="Domain" [forId]="p.id + '-domain'"><input appInput [id]="p.id + '-domain'" #d [value]="p.domain" (input)="update(p.id, { domain: d.value })" /></app-field>
                  </div>
                  <app-field label="Technology stack"><app-token-picker [options]="techOptions()" [selected]="p.technologies" (selectedChange)="update(p.id, { technologies: $event })" /></app-field>
                  <app-field label="Database" [forId]="p.id + '-db'"><input appInput [id]="p.id + '-db'" #b [value]="p.database" (input)="update(p.id, { database: b.value })" /></app-field>
                  <app-field label="Description" [forId]="p.id + '-desc'"><textarea appInput [id]="p.id + '-desc'" rows="3" #s [value]="p.description" (input)="update(p.id, { description: s.value })"></textarea></app-field>
                  <div class="space-y-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <h4 class="font-display text-[13px] font-semibold text-ink-800">Responsibilities</h4>
                      <div class="flex flex-wrap gap-1">
                        @for (g of store.responsibilityGroups(); track g.id) {
                          <button type="button" (click)="applyGroup(p, g.responsibilities)" class="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[11px] text-brand-700">+ {{ g.title }}</button>
                        }
                      </div>
                    </div>
                    @for (r of p.responsibilities; track $index; let i = $index) {
                      <div class="flex items-center gap-2">
                        <input appInput #ri [value]="r" (input)="setResponsibility(p, i, ri.value)" [attr.aria-label]="'Responsibility ' + (i + 1)" />
                        <button type="button" aria-label="Remove" (click)="removeResponsibility(p, i)"><app-icon name="trash" [size]="12" /></button>
                      </div>
                    }
                    <form class="flex gap-2 pt-1" (submit)="addResponsibility($event, p, add)">
                      <input appInput #add placeholder="Add a responsibility…" aria-label="New responsibility" />
                      <button appBtn size="sm" type="submit">Add</button>
                    </form>
                  </div>
                </div>
              }
            </div>
          } @empty {
            <p class="px-6 py-16 text-center text-[13px] text-ink-400">{{ store.projects().length ? 'No results.' : 'No projects yet — create the first one.' }}</p>
          }
        </div>
      </div>
    </div>

    <app-modal [open]="createOpen()" [wide]="true" heading="Create project" (closed)="createOpen.set(false)">
      <div class="space-y-4 pb-2">
        <app-field label="Title" [required]="true" forId="new-title"><input appInput id="new-title" cdkFocusInitial #nt [value]="form().title" (input)="set('title', nt.value)" /></app-field>
        <div class="grid gap-4 sm:grid-cols-2">
          <app-field label="Domain" forId="new-domain"><input appInput id="new-domain" #nd [value]="form().domain" (input)="set('domain', nd.value)" /></app-field>
          <app-field label="Database" forId="new-db"><input appInput id="new-db" #nb [value]="form().database" (input)="set('database', nb.value)" /></app-field>
        </div>
        <app-field label="Technology stack"><app-token-picker [options]="techOptions()" [selected]="form().technologies" (selectedChange)="set('technologies', $event)" /></app-field>
        <app-field label="Description" forId="new-desc"><textarea appInput id="new-desc" rows="3" #ns [value]="form().description" (input)="set('description', ns.value)"></textarea></app-field>
      </div>
      <ng-container modal-footer>
        <button appBtn type="button" (click)="createOpen.set(false)">Cancel</button>
        <button appBtn tone="primary" type="button" [disabled]="!form().title.trim()" (click)="create()">Create project</button>
      </ng-container>
    </app-modal>

    <app-modal [open]="deleteTarget() !== null" [danger]="true" heading="Delete this project?"
      description="It will be removed from the master library. Resumes that already use a copy are not affected." (closed)="deleteTarget.set(null)">
      <ng-container modal-footer>
        <button appBtn type="button" (click)="deleteTarget.set(null)">Cancel</button>
        <button appBtn tone="danger" type="button" cdkFocusInitial (click)="confirmDelete()">Delete</button>
      </ng-container>
    </app-modal>
  `,
})
export class SettingsProjectsComponent {
  readonly store = inject(StoreService);
  readonly query = signal("");
  readonly expanded = signal<Record<string, boolean>>({});
  readonly createOpen = signal(false);
  readonly form = signal(EMPTY);
  readonly deleteTarget = signal<ProjectMaster | null>(null);
  readonly techOptions = computed(() => Array.from(new Set(this.store.skills().map((s) => s.name))).sort());
  readonly rows = computed(() =>
    this.store.projects().filter((p) => matches(`${p.title} ${p.domain} ${p.technologies.join(" ")} ${p.description}`, this.query())),
  );

  toggle(id: string): void {
    this.expanded.update((e) => ({ ...e, [id]: !e[id] }));
  }
  update(id: string, patch: Partial<ProjectMaster>): void {
    this.store.updateProject(id, patch);
  }
  setResponsibility(p: ProjectMaster, index: number, text: string): void {
    this.update(p.id, { responsibilities: p.responsibilities.map((r, i) => (i === index ? text : r)) });
  }
  removeResponsibility(p: ProjectMaster, index: number): void {
    this.update(p.id, { responsibilities: p.responsibilities.filter((_, i) => i !== index) });
  }
  addResponsibility(event: Event, p: ProjectMaster, box: HTMLInputElement): void {
    event.preventDefault();
    const text = box.value.trim();
    if (!text) return;
    this.update(p.id, { responsibilities: [...p.responsibilities, text] });
    box.value = "";
  }
  applyGroup(p: ProjectMaster, items: string[]): void {
    this.update(p.id, { responsibilities: [...p.responsibilities, ...items.filter((r) => !p.responsibilities.includes(r))] });
  }
  set(field: keyof typeof EMPTY, value: string | string[]): void {
    this.form.update((f) => ({ ...f, [field]: value }));
  }
  openCreate(): void {
    this.form.set(EMPTY);
    this.createOpen.set(true);
  }
  create(): void {
    const f = this.form();
    if (!f.title.trim()) return;
    const created = this.store.createProject({
      title: f.title.trim(),
      client: "Internal",
      domain: f.domain.trim() || "General",
      description: f.description.trim(),
      technologies: f.technologies,
      database: f.database.trim(),
      responsibilities: [],
    });
    this.store.notify("success", "Project created", created.title);
    this.createOpen.set(false);
    this.expanded.update((e) => ({ ...e, [created.id]: true }));
  }
  confirmDelete(): void {
    const target = this.deleteTarget();
    if (target) this.store.deleteProject(target.id);
    this.store.notify("info", "Project deleted");
    this.deleteTarget.set(null);
  }
}
