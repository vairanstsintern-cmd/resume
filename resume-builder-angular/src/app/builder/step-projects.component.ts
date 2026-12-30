import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from "@angular/cdk/drag-drop";
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from "@angular/core";
import { StoreService } from "../core/store.service";
import type { Resume, ResumeProject } from "../core/types";
import { matches, move, uid } from "../core/utils";
import { UI } from "../ui/ui";
import { AutosizeDirective, TokenPickerComponent } from "./inputs";

const EMPTY_PROJECT = { title: "", domain: "", database: "", description: "", technologies: [] as string[] };

@Component({
  selector: "app-step-projects",
  imports: [CdkDrag, CdkDragHandle, CdkDropList, AutosizeDirective, TokenPickerComponent, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "flex flex-col gap-6" },
  templateUrl: "./step-projects.component.html",
})
export class StepProjectsComponent {
  private readonly store = inject(StoreService);
  readonly resume = input.required<Resume>();
  readonly patch = output<Partial<Resume>>();

  readonly query = signal("");
  readonly expanded = signal<Record<string, boolean>>({});
  readonly projectModal = signal(false);
  readonly form = signal(EMPTY_PROJECT);
  readonly pendingRemove = signal<ResumeProject | null>(null);

  readonly techOptions = computed(() => Array.from(new Set(this.store.skills().map((s) => s.name))).sort());
  readonly results = computed(() => {
    const used = new Set(this.resume().projects.map((p) => p.sourceId));
    return this.store
      .projects()
      .filter((p) => matches(`${p.title} ${p.client} ${p.domain} ${p.technologies.join(" ")}`, this.query()))
      .map((p) => ({ ...p, used: used.has(p.id) }));
  });

  summary(p: ResumeProject): string {
    const count = p.responsibilities.filter((r) => r.text.trim()).length;
    const tech = p.technologies.slice(0, 3).join(", ");
    return `${count} responsibilities${tech ? " · " + tech : ""}${p.sourceId === null ? " · manual entry" : ""}`;
  }

  toggle(id: string): void {
    this.expanded.update((e) => ({ ...e, [id]: !e[id] }));
  }
  addProject(masterId: string): void {
    const cloned = this.store.cloneProjectForResume(masterId);
    if (cloned) this.append(cloned);
  }
  addBlank(): void {
    this.append({
      id: uid("rp"), sourceId: null, title: "", role: "", technologies: [], database: "",
      description: "", responsibilities: [{ id: uid("rr"), text: "" }],
    });
  }
  private append(project: ResumeProject): void {
    this.patch.emit({ projects: [...this.resume().projects, project] });
    this.expanded.update((e) => ({ ...e, [project.id]: true }));
  }
  update(id: string, change: Partial<ResumeProject>): void {
    this.patch.emit({ projects: this.resume().projects.map((p) => (p.id === id ? { ...p, ...change } : p)) });
  }
  confirmRemove(): void {
    const target = this.pendingRemove();
    if (target) this.patch.emit({ projects: this.resume().projects.filter((p) => p.id !== target.id) });
    this.pendingRemove.set(null);
  }

  addResponsibility(p: ResumeProject): void {
    this.update(p.id, { responsibilities: [...p.responsibilities, { id: uid("rr"), text: "" }] });
  }
  updateResponsibility(p: ResumeProject, id: string, text: string): void {
    this.update(p.id, { responsibilities: p.responsibilities.map((r) => (r.id === id ? { ...r, text } : r)) });
  }
  removeResponsibility(p: ResumeProject, id: string): void {
    this.update(p.id, { responsibilities: p.responsibilities.filter((r) => r.id !== id) });
  }
  moveResponsibility(p: ResumeProject, from: number, to: number): void {
    if (to < 0 || to >= p.responsibilities.length || from === to) return;
    this.update(p.id, { responsibilities: move(p.responsibilities, from, to) });
  }

  dropProject(event: CdkDragDrop<unknown>): void {
    if (event.previousContainer !== event.container) {
      this.addProject(event.item.data as string);
      return;
    }
    this.moveProject(event.previousIndex, event.currentIndex);
  }
  moveProject(from: number, to: number): void {
    const list = this.resume().projects;
    if (to < 0 || to >= list.length || from === to) return;
    this.patch.emit({ projects: move(list, from, to) });
  }

  setField(field: keyof typeof EMPTY_PROJECT, value: string | string[]): void {
    this.form.update((f) => ({ ...f, [field]: value }));
  }
  openModal(): void {
    this.form.set({ ...EMPTY_PROJECT, title: this.query().trim() });
    this.projectModal.set(true);
  }
  saveProject(): void {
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
    this.addProject(created.id);
    this.store.notify("success", "Project added to master", `${created.title} is now reusable.`);
    this.projectModal.set(false);
  }
}
