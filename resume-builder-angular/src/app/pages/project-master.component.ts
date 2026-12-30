import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { TokenPickerComponent } from "../builder/inputs";
import { StoreService } from "../core/store.service";
import { matches } from "../core/utils";
import { UI } from "../ui/ui";

const EMPTY = { title: "", client: "", domain: "", database: "", description: "", technologies: [] as string[], responsibilities: "" };

@Component({
  selector: "app-project-master",
  imports: [TokenPickerComponent, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header heading="Project master" subtitle="Reusable project records. A resume takes a copy, so rewrites never touch what is stored here.">
      <button appBtn tone="primary" type="button" (click)="openModal('')"><app-icon name="plus" />Add project</button>
    </app-page-header>

    <div class="mx-auto flex max-w-[1180px] flex-col gap-4 px-4 py-8 md:px-8">
      <app-search class="max-w-[400px]" [value]="query()" (valueChange)="query.set($event)" placeholder="Search project, domain or technology" />
      @for (p of rows(); track p.id) {
        <div [class]="'rounded-[8px] border bg-white ' + (expanded()[p.id] ? 'border-brand-400' : 'border-line')">
          <button type="button" (click)="toggle(p.id)" [attr.aria-expanded]="!!expanded()[p.id]" class="flex w-full items-center gap-3 px-4 py-3 text-left">
            <span class="min-w-0 flex-1">
              <span class="block font-display text-sm font-semibold text-ink-900">{{ p.title }}</span>
              <span class="block text-xs text-ink-500">{{ p.domain }} · {{ p.client }} · used on {{ p.used }} {{ p.used === 1 ? 'resume' : 'resumes' }}</span>
            </span>
            <app-icon name="chevron-down" />
          </button>
          @if (expanded()[p.id]) {
            <div class="animate-fade flex flex-col gap-4 border-t border-line p-4">
              <div class="flex flex-wrap gap-1.5">
                @for (t of p.technologies; track t) { <span class="rounded-[6px] border border-line px-2 py-1 text-xs">{{ t }}</span> }
                @if (p.database) { <span class="rounded-[6px] border border-line px-2 py-1 text-xs">{{ p.database }}</span> }
              </div>
              <p class="text-[13px] leading-relaxed">{{ p.description || 'No description recorded.' }}</p>
              <ul class="ml-4 list-disc space-y-1 text-[13px]">
                @for (r of p.responsibilities; track $index) { <li>{{ r }}</li> }
              </ul>
            </div>
          }
        </div>
      } @empty {
        <app-empty-state class="rounded-[8px] border border-line bg-white" title="No projects found">
          <button appBtn type="button" (click)="openModal(query().trim())">Add a project</button>
        </app-empty-state>
      }
    </div>

    <app-modal [open]="open()" [wide]="true" heading="Add a project" description="Available to every resume builder once saved." (closed)="open.set(false)">
      <div class="grid gap-4 pb-4">
        <app-field label="Project title" [required]="true" forId="pj-title"><input appInput id="pj-title" cdkFocusInitial #t [value]="form().title" (input)="set('title', t.value)" /></app-field>
        <div class="grid gap-4 sm:grid-cols-3">
          <app-field label="Client" forId="pj-client"><input appInput id="pj-client" #c [value]="form().client" (input)="set('client', c.value)" /></app-field>
          <app-field label="Domain" forId="pj-domain"><input appInput id="pj-domain" #d [value]="form().domain" (input)="set('domain', d.value)" /></app-field>
          <app-field label="Database" forId="pj-db"><input appInput id="pj-db" #b [value]="form().database" (input)="set('database', b.value)" /></app-field>
        </div>
        <app-field label="Technology stack"><app-token-picker [options]="techOptions()" [selected]="form().technologies" (selectedChange)="set('technologies', $event)" /></app-field>
        <app-field label="Description" forId="pj-desc"><textarea appInput id="pj-desc" rows="4" #s [value]="form().description" (input)="set('description', s.value)"></textarea></app-field>
        <app-field label="Responsibilities" hint="One per line" forId="pj-resp"><textarea appInput id="pj-resp" rows="5" #r [value]="form().responsibilities" (input)="set('responsibilities', r.value)"></textarea></app-field>
      </div>
      <ng-container modal-footer>
        <button appBtn type="button" (click)="open.set(false)">Cancel</button>
        <button appBtn tone="primary" type="button" [disabled]="!form().title.trim()" (click)="save()">Add project</button>
      </ng-container>
    </app-modal>
  `,
})
export class ProjectMasterComponent {
  private readonly store = inject(StoreService);
  readonly query = signal("");
  readonly expanded = signal<Record<string, boolean>>({});
  readonly open = signal(false);
  readonly form = signal(EMPTY);
  readonly techOptions = computed(() => Array.from(new Set(this.store.skills().map((s) => s.name))).sort());
  readonly rows = computed(() => {
    const usage = new Map<string, number>();
    for (const r of this.store.resumes())
      for (const p of r.projects) if (p.sourceId) usage.set(p.sourceId, (usage.get(p.sourceId) ?? 0) + 1);
    return this.store
      .projects()
      .filter((p) => matches(`${p.title} ${p.client} ${p.domain} ${p.technologies.join(" ")} ${p.description}`, this.query()))
      .map((p) => ({ ...p, used: usage.get(p.id) ?? 0 }));
  });

  toggle(id: string): void {
    this.expanded.update((e) => ({ ...e, [id]: !e[id] }));
  }
  set(field: keyof typeof EMPTY, value: string | string[]): void {
    this.form.update((f) => ({ ...f, [field]: value }));
  }
  openModal(title: string): void {
    this.form.set({ ...EMPTY, title });
    this.open.set(true);
  }
  save(): void {
    const f = this.form();
    if (!f.title.trim()) return;
    const created = this.store.createProject({
      title: f.title.trim(),
      client: f.client.trim() || "Internal",
      domain: f.domain.trim() || "General",
      description: f.description.trim(),
      technologies: f.technologies,
      database: f.database.trim(),
      responsibilities: f.responsibilities.split("\n").map((r) => r.trim()).filter(Boolean),
    });
    this.store.notify("success", "Project created", `${created.title} is reusable across every resume.`);
    this.open.set(false);
  }
}
