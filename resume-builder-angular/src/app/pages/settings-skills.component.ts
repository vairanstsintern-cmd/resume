import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { StoreService } from "../core/store.service";
import { UI } from "../ui/ui";

/** Keeps an empty group alive until a real skill is added (same as the React app). */
const PLACEHOLDER = "__placeholder";

@Component({
  selector: "app-settings-skills",
  imports: [...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header heading="Skill Set" subtitle="Manage technology groups and the skills inside them." />
    <div class="px-5 py-4">
      <div class="grid h-[calc(100vh-140px)] grid-cols-[260px_1fr] gap-4 overflow-hidden">
        <div class="flex flex-col overflow-hidden rounded-[8px] border border-line bg-white">
          <div class="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 class="font-display text-sm font-semibold text-ink-900">Groups</h2>
            <button appBtn size="sm" type="button" (click)="openGroupModal(false)">Add group</button>
          </div>
          <div class="flex-1 overflow-y-auto py-1">
            @for (g of groups(); track g.name) {
              <button type="button" (click)="selected.set(g.name)"
                [class]="'flex w-full items-center justify-between px-4 py-2.5 text-left ' + (active()?.name === g.name ? 'bg-brand-50 text-brand-700' : 'hover:bg-line-soft')">
                <span class="font-display text-[13px] font-medium">{{ g.name }}</span>
                <span class="rounded-full bg-line px-1.5 text-[11px]">{{ g.items.length }}</span>
              </button>
            }
          </div>
        </div>

        <div class="flex flex-col overflow-hidden rounded-[8px] border border-line bg-white">
          @if (active(); as g) {
            <div class="flex items-center gap-2 border-b border-line px-6 py-3">
              <h2 class="font-display text-sm font-semibold text-ink-900">{{ g.name }}</h2>
              <button type="button" aria-label="Rename group" (click)="openGroupModal(true)"><app-icon name="edit" [size]="13" /></button>
              <span class="ml-auto text-[13px] text-ink-500">{{ g.items.length }} technologies</span>
            </div>
            <form class="flex gap-2 border-b border-line px-6 py-3" (submit)="addSkill($event)">
              <input appInput #n [value]="skillName()" (input)="skillName.set(n.value)" placeholder="e.g. ReactJS, Spring Boot…" aria-label="Technology name" />
              <button appBtn type="submit">Add</button>
            </form>
            <div class="flex flex-wrap content-start gap-2 overflow-y-auto p-6">
              @for (s of g.items; track s.id) {
                <span class="flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-[13px]">
                  {{ s.name }}
                  <button type="button" [attr.aria-label]="'Remove ' + s.name" (click)="removeSkill(s.id, s.name)" class="text-ink-400 hover:text-danger">×</button>
                </span>
              } @empty {
                <p class="w-full text-center text-[13px] text-ink-400">No technologies yet.</p>
              }
            </div>
          } @else {
            <p class="m-auto text-sm text-ink-400">Select a group to manage its technologies.</p>
          }
        </div>
      </div>
    </div>

    <app-modal [open]="modal()" [heading]="renaming() ? 'Rename group' : 'Create skill group'" (closed)="modal.set(false)">
      <app-field class="pb-4" label="Group name" [required]="true" forId="group-name">
        <input appInput id="group-name" cdkFocusInitial #gn [value]="groupName()" (input)="groupName.set(gn.value)" (keydown.enter)="saveGroup()" />
      </app-field>
      <ng-container modal-footer>
        <button appBtn type="button" (click)="modal.set(false)">Cancel</button>
        <button appBtn tone="primary" type="button" [disabled]="!groupName().trim()" (click)="saveGroup()">{{ renaming() ? 'Rename' : 'Create group' }}</button>
      </ng-container>
    </app-modal>
  `,
})
export class SettingsSkillsComponent {
  private readonly store = inject(StoreService);
  readonly selected = signal<string | null>(null);
  readonly skillName = signal("");
  readonly modal = signal(false);
  readonly renaming = signal(false);
  readonly groupName = signal("");

  readonly groups = computed(() => {
    const map = new Map<string, { id: string; name: string }[]>();
    for (const s of this.store.skills()) {
      const list = map.get(s.category) ?? [];
      if (!s.name.startsWith(PLACEHOLDER)) list.push(s);
      map.set(s.category, list);
    }
    return Array.from(map, ([name, items]) => ({ name, items }));
  });
  readonly active = computed(() => this.groups().find((g) => g.name === this.selected()) ?? this.groups()[0] ?? null);

  openGroupModal(rename: boolean): void {
    this.renaming.set(rename);
    this.groupName.set(rename ? this.active()?.name ?? "" : "");
    this.modal.set(true);
  }
  saveGroup(): void {
    const name = this.groupName().trim();
    if (!name) return;
    const current = this.active()?.name;
    if (this.renaming() && current) {
      this.store.skills().filter((s) => s.category === current).forEach((s) => this.store.updateSkill(s.id, { category: name }));
      this.store.notify("success", "Group renamed", `"${current}" → "${name}"`);
    } else {
      this.store.createSkill(`${PLACEHOLDER}_${Date.now()}`, name);
      this.store.notify("success", "Group created", `"${name}" is ready — add technologies to it.`);
    }
    this.selected.set(name);
    this.modal.set(false);
  }
  addSkill(event: Event): void {
    event.preventDefault();
    const name = this.skillName().trim();
    const group = this.active();
    if (!name || !group) return;
    const { created } = this.store.createSkill(name, group.name);
    this.store.notify(created ? "success" : "info", created ? "Technology added" : "Already exists", name);
    this.skillName.set("");
  }
  removeSkill(id: string, name: string): void {
    this.store.deleteSkill(id);
    this.store.notify("info", "Technology removed", name);
  }
}
