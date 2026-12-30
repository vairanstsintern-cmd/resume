import { Injectable, computed, inject, signal } from "@angular/core";
import { Observable, firstValueFrom } from "rxjs";
import { ApiService } from "./api.service";
import type { Database } from "./mock-db";
import {
  Client,
  DEFAULT_SECTIONS,
  ID,
  ProjectMaster,
  ResponsibilityGroup,
  Resume,
  ResumeProject,
  ResumeTemplate,
  Skill,
  SummaryMaster,
  Toast,
} from "./types";
import { normalizeKey, uid } from "./utils";

export type LoadStatus = "loading" | "ready" | "error";

const EMPTY: Database = {
  employees: [],
  clients: [],
  skills: [],
  projects: [],
  summaries: [],
  responsibilityGroups: [],
  templates: [],
  resumes: [],
};

/* Application state, held in signals.
   Writes update the screen immediately and are sent to the API;
   if the API rejects one, the user is told and data is re-read. */
@Injectable({ providedIn: "root" })
export class StoreService {
  private readonly api = inject(ApiService);
  private readonly db = signal<Database>(EMPTY);

  readonly status = signal<LoadStatus>("loading");
  readonly toasts = signal<Toast[]>([]);

  readonly employees = computed(() => this.db().employees);
  readonly clients = computed(() => this.db().clients);
  readonly skills = computed(() => this.db().skills);
  readonly projects = computed(() => this.db().projects);
  readonly summaries = computed(() => this.db().summaries);
  readonly responsibilityGroups = computed(() => this.db().responsibilityGroups);
  readonly templates = computed(() => this.db().templates);
  readonly resumes = computed(() => this.db().resumes);

  constructor() {
    void this.reload();
  }

  async reload(): Promise<void> {
    try {
      this.db.set(await firstValueFrom(this.api.bootstrap()));
      this.status.set("ready");
    } catch {
      this.status.set("error");
    }
  }

  async resetData(): Promise<void> {
    this.db.set(await firstValueFrom(this.api.reset()));
    this.notify("success", "Demo data restored");
  }

  /* ---------------- toasts ---------------- */

  notify(tone: Toast["tone"], title: string, detail?: string): void {
    const id = uid("tst");
    this.toasts.update((list) => [...list, { id, tone, title, detail }]);
    setTimeout(() => this.dismissToast(id), 4000);
  }

  dismissToast(id: ID): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  /* ---------------- plumbing ---------------- */

  private set<K extends keyof Database>(key: K, next: (rows: Database[K]) => Database[K]): void {
    this.db.update((db) => ({ ...db, [key]: next(db[key]) }));
  }

  private push(action: string, request: Observable<unknown>): void {
    request.subscribe({
      error: () => {
        this.notify("danger", `${action} failed`, "The change was not saved. Data has been re-read.");
        void this.reload();
      },
    });
  }

  /* ---------------- resumes ---------------- */

  getResume(id: ID): Resume | undefined {
    return this.resumes().find((r) => r.id === id);
  }

  /** Awaited create-or-update. Throws so the editor can offer Retry. */
  async persistResume(resume: Resume): Promise<Resume> {
    const saved = await firstValueFrom(this.api.update("resumes", resume.id, resume));
    this.set("resumes", (rows) =>
      rows.some((r) => r.id === saved.id)
        ? rows.map((r) => (r.id === saved.id ? saved : r))
        : [saved, ...rows],
    );
    return saved;
  }

  deleteResume(id: ID): void {
    this.set("resumes", (rows) => rows.filter((r) => r.id !== id));
    this.push("Delete resume", this.api.remove("resumes", id));
  }

  prepareResumeDuplicate(id: ID): Resume | null {
    const original = this.getResume(id);
    if (!original) return null;
    const now = new Date().toISOString();
    const copy: Resume = structuredClone(original);
    copy.id = uid("rs");
    copy.status = "Draft";
    copy.createdAt = now;
    copy.updatedAt = now;
    copy.summaryBlocks.forEach((b) => (b.id = uid("rsb")));
    copy.skillGroups.forEach((g) => (g.id = uid("rsg")));
    copy.experience.forEach((e) => (e.id = uid("rex")));
    copy.projects.forEach((p) => {
      p.id = uid("rp");
      p.responsibilities.forEach((r) => (r.id = uid("rr")));
    });
    return copy;
  }

  /* ---------------- skills ---------------- */

  createSkill(name: string, category: string): { skill: Skill; created: boolean } {
    const key = normalizeKey(name);
    const existing = this.skills().find((s) => normalizeKey(s.name) === key);
    if (existing) return { skill: existing, created: false };
    const skill: Skill = {
      id: uid("sk"),
      name: name.trim(),
      category,
      description: "",
      status: "Active",
      createdAt: new Date().toISOString(),
    };
    this.set("skills", (rows) => [...rows, skill]);
    this.push("Create skill", this.api.create("skills", skill));
    return { skill, created: true };
  }

  updateSkill(id: ID, patch: Partial<Pick<Skill, "name" | "category">>): void {
    const current = this.skills().find((s) => s.id === id);
    if (!current) return;
    const next = { ...current, ...patch };
    this.set("skills", (rows) => rows.map((s) => (s.id === id ? next : s)));
    this.push("Update skill", this.api.update("skills", id, next));
  }

  deleteSkill(id: ID): void {
    this.set("skills", (rows) => rows.filter((s) => s.id !== id));
    this.push("Delete skill", this.api.remove("skills", id));
  }

  /* ---------------- projects ---------------- */

  createProject(project: Omit<ProjectMaster, "id">): ProjectMaster {
    const created: ProjectMaster = { ...project, id: uid("pj") };
    this.set("projects", (rows) => [...rows, created]);
    this.push("Create project", this.api.create("projects", created));
    return created;
  }

  updateProject(id: ID, patch: Partial<Omit<ProjectMaster, "id">>): void {
    const current = this.projects().find((p) => p.id === id);
    if (!current) return;
    const next = { ...current, ...patch };
    this.set("projects", (rows) => rows.map((p) => (p.id === id ? next : p)));
    this.push("Update project", this.api.update("projects", id, next));
  }

  deleteProject(id: ID): void {
    this.set("projects", (rows) => rows.filter((p) => p.id !== id));
    this.push("Delete project", this.api.remove("projects", id));
  }

  /** Master -> resume: a deep copy, so resume edits never reach the master. */
  cloneProjectForResume(masterId: ID): ResumeProject | null {
    const master = this.projects().find((p) => p.id === masterId);
    if (!master) return null;
    return {
      id: uid("rp"),
      sourceId: master.id,
      title: master.title,
      role: "",
      technologies: [...master.technologies],
      database: master.database,
      description: master.description,
      responsibilities: master.responsibilities.map((text) => ({ id: uid("rr"), text })),
    };
  }

  /* ---------------- responsibility groups ---------------- */

  createResponsibilityGroup(title: string): void {
    const group: ResponsibilityGroup = { id: uid("rg"), title: title.trim(), responsibilities: [] };
    this.set("responsibilityGroups", (rows) => [...rows, group]);
    this.push("Create responsibility group", this.api.create("responsibility-groups", group));
  }

  updateResponsibilityGroup(id: ID, patch: Partial<Omit<ResponsibilityGroup, "id">>): void {
    const current = this.responsibilityGroups().find((g) => g.id === id);
    if (!current) return;
    const next = { ...current, ...patch };
    this.set("responsibilityGroups", (rows) => rows.map((g) => (g.id === id ? next : g)));
    this.push("Update responsibility group", this.api.update("responsibility-groups", id, next));
  }

  deleteResponsibilityGroup(id: ID): void {
    this.set("responsibilityGroups", (rows) => rows.filter((g) => g.id !== id));
    this.push("Delete responsibility group", this.api.remove("responsibility-groups", id));
  }

  /* ---------------- summaries / clients ---------------- */

  createSummary(label: string, role: string, bullets: string[]): SummaryMaster {
    const summary: SummaryMaster = {
      id: uid("sm"),
      label: label.trim(),
      role: role.trim(),
      bullets: bullets.map((b) => b.trim()).filter(Boolean),
    };
    this.set("summaries", (rows) => [...rows, summary]);
    this.push("Create summary", this.api.create("summaries", summary));
    return summary;
  }

  createClient(name: string, industry: string): Client {
    const client: Client = { id: uid("cl"), name: name.trim(), industry: industry.trim() };
    this.set("clients", (rows) => [...rows, client]);
    this.push("Create client", this.api.create("clients", client));
    return client;
  }

  /* ---------------- templates ---------------- */

  readonly activeTemplate = computed<ResumeTemplate>(() => {
    const all = this.templates();
    return all.find((t) => t.status === "Active") ?? all[all.length - 1]!;
  });

  uploadTemplate(input: {
    name: string;
    fileName: string;
    fileSize: number;
    layout: ResumeTemplate["layout"];
  }): ResumeTemplate {
    const now = new Date().toISOString();
    const siblings = this.templates()
      .filter((t) => normalizeKey(t.name) === normalizeKey(input.name))
      .sort((a, b) => b.version - a.version);
    const created: ResumeTemplate = {
      ...input,
      id: uid("tp"),
      name: input.name.trim(),
      version: (siblings[0]?.version ?? 0) + 1,
      status: "Active",
      uploadedBy: "Demo Recruiter",
      createdAt: now,
      updatedAt: now,
    };
    this.set("templates", (rows) => [
      ...rows.map((t) => ({
        ...t,
        status: "Inactive" as const,
        supersededBy: t.id === siblings[0]?.id ? created.id : t.supersededBy,
      })),
      created,
    ]);
    this.push("Upload template", this.api.create("templates", created));
    return created;
  }

  activateTemplate(id: ID): void {
    this.set("templates", (rows) =>
      rows.map((t) => ({ ...t, status: t.id === id ? ("Active" as const) : ("Inactive" as const) })),
    );
    this.push("Activate template", this.api.activateTemplate(id));
  }
}

/** Empty resume shell for the create flow. */
export function blankResume(): Resume {
  return {
    id: "",
    employeeId: "",
    clientId: "",
    employeeName: "",
    employeeCode: "",
    qualification: "",
    designation: "",
    experienceYears: 0,
    experienceMonths: 0,
    experienceLabel: "",
    status: "Draft",
    submissionDate: null,
    templateId: "",
    templateVersion: 0,
    summaryBlocks: [],
    skillGroups: [],
    experience: [],
    projects: [],
    education: "",
    certifications: [],
    sections: DEFAULT_SECTIONS.map((s) => ({ ...s })),
    createdAt: "",
    updatedAt: "",
  };
}
