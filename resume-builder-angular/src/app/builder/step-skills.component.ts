import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from "@angular/cdk/drag-drop";
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from "@angular/core";
import { StoreService } from "../core/store.service";
import { Resume, ResumeSummaryBlock, SKILL_CATEGORIES } from "../core/types";
import { matches, move, normalizeKey, uid } from "../core/utils";
import { UI } from "../ui/ui";
import { AutosizeDirective } from "./inputs";

@Component({
  selector: "app-step-skills",
  imports: [CdkDrag, CdkDragHandle, CdkDropList, AutosizeDirective, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "flex flex-col gap-6" },
  templateUrl: "./step-skills.component.html",
})
export class StepSkillsComponent {
  private readonly store = inject(StoreService);
  readonly resume = input.required<Resume>();
  readonly patch = output<Partial<Resume>>();

  readonly categories = SKILL_CATEGORIES;
  readonly skillQuery = signal("");
  readonly summaryQuery = signal("");
  readonly collapsed = signal<Record<string, boolean>>({});
  readonly skillModal = signal(false);
  readonly summaryModal = signal(false);
  readonly newSkillName = signal("");
  readonly newSkillCategory = signal<string>(SKILL_CATEGORIES[0]);
  readonly newSummary = signal({ label: "", role: "", bullets: "" });

  private readonly selected = computed(
    () => new Set(this.resume().skillGroups.flatMap((g) => g.skills.map(normalizeKey))),
  );
  readonly totalSkills = computed(() => this.resume().skillGroups.reduce((n, g) => n + g.skills.length, 0));

  readonly grouped = computed(() => {
    const map = new Map<string, { id: string; name: string; added: boolean }[]>();
    for (const s of this.store.skills()) {
      if (s.status !== "Active" || s.name.startsWith("__placeholder") || !matches(`${s.name} ${s.category}`, this.skillQuery())) continue;
      const list = map.get(s.category) ?? [];
      list.push({ id: s.id, name: s.name, added: this.selected().has(normalizeKey(s.name)) });
      map.set(s.category, list);
    }
    return Array.from(map, ([category, items]) => ({ category, items }));
  });
  readonly summaryResults = computed(() =>
    this.store.summaries().filter((s) => matches(`${s.label} ${s.role} ${s.bullets.join(" ")}`, this.summaryQuery())),
  );
  readonly duplicateSkill = computed(() => {
    const key = normalizeKey(this.newSkillName());
    return !!key && this.store.skills().some((s) => normalizeKey(s.name) === key);
  });

  /* ---------------- skills ---------------- */

  private addSkillByName(name: string, category: string): void {
    const groups = this.resume().skillGroups;
    const existing = groups.find((g) => g.category === category);
    if (existing?.skills.some((s) => normalizeKey(s) === normalizeKey(name))) return;
    this.patch.emit({
      skillGroups: existing
        ? groups.map((g) => (g.id === existing.id ? { ...g, skills: [...g.skills, name] } : g))
        : [...groups, { id: uid("rg"), category, skills: [name] }],
    });
  }
  addSkillById(id: string): void {
    const skill = this.store.skills().find((s) => s.id === id);
    if (skill) this.addSkillByName(skill.name, skill.category);
  }
  removeSkill(groupId: string, name: string): void {
    this.patch.emit({
      skillGroups: this.resume()
        .skillGroups.map((g) => (g.id === groupId ? { ...g, skills: g.skills.filter((s) => s !== name) } : g))
        .filter((g) => g.skills.length > 0),
    });
  }
  removeGroup(groupId: string): void {
    this.patch.emit({ skillGroups: this.resume().skillGroups.filter((g) => g.id !== groupId) });
  }
  toggleGroup(id: string): void {
    this.collapsed.update((c) => ({ ...c, [id]: !c[id] }));
  }
  openSkillModal(): void {
    this.newSkillName.set(this.skillQuery().trim());
    this.skillModal.set(true);
  }
  saveSkill(): void {
    const name = this.newSkillName().trim();
    if (!name) return;
    const { skill, created } = this.store.createSkill(name, this.newSkillCategory());
    this.addSkillByName(skill.name, skill.category);
    this.store.notify(
      created ? "success" : "info",
      created ? "Skill added to master" : "Skill already exists",
      created ? `${skill.name} is now reusable across every resume.` : `${skill.name} was added to this resume.`,
    );
    this.skillModal.set(false);
  }

  /* ---------------- summaries ---------------- */

  addSummaryById(id: string): void {
    const master = this.store.summaries().find((s) => s.id === id);
    if (!master) return;
    const blocks = this.resume().summaryBlocks;
    const existing = new Set(blocks.map((b) => normalizeKey(b.text)));
    const additions: ResumeSummaryBlock[] = master.bullets
      .filter((b) => !existing.has(normalizeKey(b)))
      .map((text) => ({ id: uid("rsb"), sourceId: master.id, text }));
    if (!additions.length) {
      this.store.notify("info", "Already added", `Every point from ${master.label} is already in this resume.`);
      return;
    }
    this.patch.emit({ summaryBlocks: [...blocks, ...additions] });
  }
  addBlankPoint(): void {
    this.patch.emit({ summaryBlocks: [...this.resume().summaryBlocks, { id: uid("rsb"), sourceId: null, text: "" }] });
  }
  updateBlock(id: string, text: string): void {
    this.patch.emit({ summaryBlocks: this.resume().summaryBlocks.map((b) => (b.id === id ? { ...b, text } : b)) });
  }
  removeBlock(id: string): void {
    this.patch.emit({ summaryBlocks: this.resume().summaryBlocks.filter((b) => b.id !== id) });
  }
  setSummaryField(field: "label" | "role" | "bullets", value: string): void {
    this.newSummary.update((s) => ({ ...s, [field]: value }));
  }
  saveSummary(): void {
    const form = this.newSummary();
    const bullets = form.bullets.split("\n").map((b) => b.trim()).filter(Boolean);
    if (!form.label.trim() || !bullets.length) return;
    const created = this.store.createSummary(form.label, form.role, bullets);
    this.patch.emit({
      summaryBlocks: [
        ...this.resume().summaryBlocks,
        ...bullets.map((text) => ({ id: uid("rsb"), sourceId: created.id, text })),
      ],
    });
    this.store.notify("success", "Summary saved to master", `${created.label} is now reusable.`);
    this.newSummary.set({ label: "", role: "", bullets: "" });
    this.summaryModal.set(false);
  }

  /* ---------------- drag and drop ---------------- */

  dropGroups(event: CdkDragDrop<unknown>): void {
    if (event.previousContainer !== event.container) {
      this.addSkillById(event.item.data as string);
      return;
    }
    this.moveGroup(event.previousIndex, event.currentIndex);
  }
  moveGroup(from: number, to: number): void {
    const groups = this.resume().skillGroups;
    if (to < 0 || to >= groups.length || from === to) return;
    this.patch.emit({ skillGroups: move(groups, from, to) });
  }
  dropChip(groupId: string, event: CdkDragDrop<unknown>): void {
    this.patch.emit({
      skillGroups: this.resume().skillGroups.map((g) => {
        if (g.id !== groupId) return g;
        const skills = [...g.skills];
        moveItemInArray(skills, event.previousIndex, event.currentIndex);
        return { ...g, skills };
      }),
    });
  }
  dropSummary(event: CdkDragDrop<unknown>): void {
    if (event.previousContainer !== event.container) {
      this.addSummaryById(event.item.data as string);
      return;
    }
    this.movePoint(event.previousIndex, event.currentIndex);
  }
  movePoint(from: number, to: number): void {
    const blocks = this.resume().summaryBlocks;
    if (to < 0 || to >= blocks.length || from === to) return;
    this.patch.emit({ summaryBlocks: move(blocks, from, to) });
  }
}
