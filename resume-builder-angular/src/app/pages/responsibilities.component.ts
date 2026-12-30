import { ChangeDetectionStrategy, Component, inject, signal } from "@angular/core";
import { StoreService } from "../core/store.service";
import type { ResponsibilityGroup } from "../core/types";
import { UI } from "../ui/ui";

@Component({
  selector: "app-responsibilities",
  imports: [...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header heading="Common Responsibilities" subtitle="Reusable responsibility templates grouped by role.">
      <button appBtn tone="primary" type="button" (click)="openModal(null)"><app-icon name="plus" [size]="14" />Add group</button>
    </app-page-header>

    <div class="grid gap-4 px-5 py-4 md:grid-cols-2 xl:grid-cols-3">
      @for (g of store.responsibilityGroups(); track g.id) {
        <div class="flex flex-col rounded-[8px] border border-line bg-white shadow-card">
          <div class="flex items-center gap-2 border-b border-line px-5 py-3">
            <h3 class="flex-1 font-display text-sm font-semibold text-ink-900">{{ g.title }}</h3>
            <button type="button" aria-label="Rename group" (click)="openModal(g)"><app-icon name="edit" [size]="13" /></button>
            <button type="button" aria-label="Delete group" (click)="deleteTarget.set(g)" class="text-danger"><app-icon name="trash" [size]="13" /></button>
          </div>
          <div class="flex-1 space-y-1.5 px-5 py-3">
            @for (r of g.responsibilities; track $index; let i = $index) {
              <div class="flex items-center gap-2">
                <input appInput #ri [value]="r" (input)="setBullet(g, i, ri.value)" [attr.aria-label]="'Responsibility ' + (i + 1)" />
                <button type="button" aria-label="Remove" (click)="removeBullet(g, i)" class="text-ink-400 hover:text-danger"><app-icon name="trash" [size]="12" /></button>
              </div>
            } @empty {
              <p class="text-[13px] text-ink-400">No responsibilities yet.</p>
            }
          </div>
          <form class="flex gap-2 border-t border-line px-5 py-3" (submit)="addBullet($event, g, add)">
            <input appInput #add placeholder="Add a responsibility…" aria-label="New responsibility" />
            <button appBtn size="sm" type="submit">Add</button>
          </form>
        </div>
      } @empty {
        <p class="col-span-full rounded-[8px] border border-line bg-white py-16 text-center text-[13px] text-ink-400">No groups yet — create the first one.</p>
      }
    </div>

    <app-modal [open]="modal()" [heading]="editing() ? 'Rename group' : 'Create responsibility group'" (closed)="modal.set(false)">
      <app-field class="pb-4" label="Group title" [required]="true" forId="rg-title">
        <input appInput id="rg-title" cdkFocusInitial #t [value]="title()" (input)="title.set(t.value)" (keydown.enter)="save()" placeholder="e.g. Frontend Developer" />
      </app-field>
      <ng-container modal-footer>
        <button appBtn type="button" (click)="modal.set(false)">Cancel</button>
        <button appBtn tone="primary" type="button" [disabled]="!title().trim()" (click)="save()">{{ editing() ? 'Rename' : 'Create group' }}</button>
      </ng-container>
    </app-modal>

    <app-modal [open]="deleteTarget() !== null" [danger]="true" heading="Delete this group?"
      description="The group and all its responsibility bullets will be permanently removed." (closed)="deleteTarget.set(null)">
      <ng-container modal-footer>
        <button appBtn type="button" (click)="deleteTarget.set(null)">Cancel</button>
        <button appBtn tone="danger" type="button" cdkFocusInitial (click)="confirmDelete()">Delete</button>
      </ng-container>
    </app-modal>
  `,
})
export class ResponsibilitiesComponent {
  readonly store = inject(StoreService);
  readonly modal = signal(false);
  readonly editing = signal<ResponsibilityGroup | null>(null);
  readonly title = signal("");
  readonly deleteTarget = signal<ResponsibilityGroup | null>(null);

  openModal(group: ResponsibilityGroup | null): void {
    this.editing.set(group);
    this.title.set(group?.title ?? "");
    this.modal.set(true);
  }
  save(): void {
    const title = this.title().trim();
    if (!title) return;
    const group = this.editing();
    if (group) this.store.updateResponsibilityGroup(group.id, { title });
    else this.store.createResponsibilityGroup(title);
    this.store.notify("success", group ? "Group renamed" : "Group created", title);
    this.modal.set(false);
  }
  setBullet(g: ResponsibilityGroup, index: number, text: string): void {
    this.store.updateResponsibilityGroup(g.id, { responsibilities: g.responsibilities.map((r, i) => (i === index ? text : r)) });
  }
  removeBullet(g: ResponsibilityGroup, index: number): void {
    this.store.updateResponsibilityGroup(g.id, { responsibilities: g.responsibilities.filter((_, i) => i !== index) });
  }
  addBullet(event: Event, g: ResponsibilityGroup, box: HTMLInputElement): void {
    event.preventDefault();
    const text = box.value.trim();
    if (!text) return;
    this.store.updateResponsibilityGroup(g.id, { responsibilities: [...g.responsibilities, text] });
    box.value = "";
  }
  confirmDelete(): void {
    const target = this.deleteTarget();
    if (target) this.store.deleteResponsibilityGroup(target.id);
    this.store.notify("info", "Group deleted");
    this.deleteTarget.set(null);
  }
}
