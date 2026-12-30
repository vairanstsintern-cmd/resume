import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from "@angular/core";
import { Router } from "@angular/router";
import { downloadResumeDocx } from "../core/docx";
import { StoreService, blankResume } from "../core/store.service";
import type { Resume, SectionKey } from "../core/types";
import { avatarTint, experienceText, initials, uid } from "../core/utils";
import { UI } from "../ui/ui";
import { LivePreviewComponent } from "./live-preview.component";
import type { EchoSignal } from "./resume-document.component";
import { StepBasicComponent } from "./step-basic.component";
import { StepProjectsComponent } from "./step-projects.component";
import { StepSkillsComponent } from "./step-skills.component";
import { BUILDER_STEPS, StepperComponent } from "./stepper.component";

type SaveState = "clean" | "dirty" | "saving" | "saved" | "failed";

const SECTION_OF: Partial<Record<keyof Resume, SectionKey>> = {
  summaryBlocks: "summary",
  skillGroups: "skills",
  projects: "projects",
  experience: "experience",
  education: "education",
  certifications: "certifications",
};

function collectErrors(r: Resume): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!r.employeeId) errors["employeeId"] = "Select the employee this resume is for.";
  if (!r.clientId) errors["clientId"] = "Select the client this resume is going to.";
  if (!r.designation.trim()) errors["designation"] = "Enter the designation to present to this client.";
  if (r.experienceYears === 0 && r.experienceMonths === 0) errors["experience"] = "Enter the relevant experience for this requirement.";
  return errors;
}

@Component({
  selector: "app-resume-builder",
  imports: [LivePreviewComponent, StepBasicComponent, StepProjectsComponent, StepSkillsComponent, StepperComponent, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { "(window:beforeunload)": "beforeUnload($event)" },
  templateUrl: "./resume-builder.component.html",
})
export class ResumeBuilderComponent implements OnInit {
  private readonly store = inject(StoreService);
  private readonly router = inject(Router);
  /** Route parameter; absent on /resumes/create. */
  readonly id = input<string>();

  readonly draft = signal<Resume>(blankResume());
  readonly missing = signal(false);
  readonly step = signal(1);
  readonly furthest = signal(1);
  readonly errors = signal<Record<string, string>>({});
  readonly saveState = signal<SaveState>("clean");
  readonly echo = signal<EchoSignal | null>(null);
  readonly cancelOpen = signal(false);
  readonly downloading = signal(false);

  private dirty = false;
  private saving = false;
  private destroyed = false;
  private nonce = 0;
  private editSeq = 0;
  private echoTimer?: ReturnType<typeof setTimeout>;
  private autosaveTimer?: ReturnType<typeof setTimeout>;

  readonly experienceText = experienceText;
  readonly initials = initials;
  readonly avatarTint = avatarTint;

  readonly isNew = computed(() => !this.id());
  readonly isLast = computed(() => this.step() === BUILDER_STEPS.length);
  readonly template = computed(
    () => this.store.templates().find((t) => t.id === this.draft().templateId) ?? this.store.activeTemplate(),
  );
  readonly clientName = computed(() => this.store.clients().find((c) => c.id === this.draft().clientId)?.name ?? "");
  readonly updatedLabel = computed(() =>
    new Date(this.draft().updatedAt || Date.now()).toLocaleString("en-GB", {
      day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    }),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.echoTimer);
      clearTimeout(this.autosaveTimer);
    });
  }

  ngOnInit(): void {
    const id = this.id();
    if (!id) {
      const template = this.store.activeTemplate();
      this.draft.set({ ...blankResume(), templateId: template.id, templateVersion: template.version });
      return;
    }
    const existing = this.store.getResume(id);
    if (!existing) {
      this.missing.set(true);
      return;
    }
    this.draft.set(structuredClone(existing));
    this.furthest.set(BUILDER_STEPS.length);
  }

  /* ---------------- edits ---------------- */

  patch(change: Partial<Resume>): void {
    this.draft.update((d) => ({ ...d, ...change }));
    this.dirty = true;
    this.editSeq += 1;
    this.saveState.set("dirty");

    // Drop an error as soon as its field becomes valid.
    const fresh = collectErrors(this.draft());
    this.errors.update((shown) => Object.fromEntries(Object.entries(shown).filter(([key]) => fresh[key])));

    const hit = (Object.keys(change) as (keyof Resume)[]).map((k) => SECTION_OF[k]).find(Boolean);
    this.flash(hit ?? "employee");
    this.scheduleAutosave();
  }

  private flash(key: SectionKey): void {
    this.nonce += 1;
    this.echo.set({ key, nonce: this.nonce });
    clearTimeout(this.echoTimer);
    this.echoTimer = setTimeout(() => this.echo.set(null), 1200);
  }

  /** Saved resumes are written back after 1.5s of idle. New ones are left alone. */
  private scheduleAutosave(): void {
    clearTimeout(this.autosaveTimer);
    if (!this.draft().id) return;
    this.autosaveTimer = setTimeout(() => {
      if (this.saving) this.scheduleAutosave();
      else void this.persist(null, null, true);
    }, 1500);
  }

  private validate(): boolean {
    const errors = collectErrors(this.draft());
    this.errors.set(errors);
    return Object.keys(errors).length === 0;
  }

  goToStep(target: number): void {
    if (target > this.step() && !this.validate()) {
      this.step.set(1);
      this.store.notify("danger", "Some details are missing", "Complete the highlighted fields to continue.");
      return;
    }
    this.step.set(target);
    this.furthest.update((f) => Math.max(f, target));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- persistence ---------------- */

  async persist(status: Resume["status"] | null, message: string | null, silent = false): Promise<Resume | null> {
    if (!this.validate()) {
      if (!silent) {
        this.step.set(1);
        this.store.notify("danger", "Cannot save yet", "Employee, client, designation and experience are required.");
      }
      return null;
    }
    const d = this.draft();
    const now = new Date().toISOString();
    const payload: Resume = {
      ...d,
      id: d.id || uid("rs"),
      status: status ?? d.status,
      createdAt: d.createdAt || now,
      updatedAt: now,
    };
    const seq = this.editSeq;
    this.saving = true;
    this.saveState.set("saving");
    try {
      const saved = await this.store.persistResume(payload);
      // Merge only server-owned fields: typing may have continued meanwhile.
      this.draft.update((current) => ({
        ...current,
        id: saved.id,
        status: saved.status,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
      }));
      if (this.editSeq === seq) {
        this.dirty = false;
        this.saveState.set("saved");
      } else {
        this.saveState.set("dirty");
        if (!this.destroyed) this.scheduleAutosave();
      }
      if (message) this.store.notify("success", message, `${saved.employeeName} — ${saved.designation}`);
      return saved;
    } catch {
      this.saveState.set("failed");
      this.store.notify("danger", "Save resume failed", "Your changes are still on screen. Try again.");
      return null;
    } finally {
      this.saving = false;
    }
  }

  async saveAndExit(): Promise<void> {
    const status = this.draft().status;
    const saved = await this.persist(status === "Draft" ? "Ready" : status, "Resume saved");
    if (saved) await this.router.navigate(["/resumes", saved.id, "view"]);
  }

  async download(): Promise<void> {
    const saved = await this.persist(null, "Resume saved");
    if (!saved) return;
    this.downloading.set(true);
    try {
      await downloadResumeDocx(saved, this.template(), this.clientName());
      this.store.notify("success", "Download started", `${this.template().name} v${this.template().version}`);
    } catch {
      this.store.notify("danger", "Download failed", "The document could not be generated. Try again.");
    } finally {
      this.downloading.set(false);
    }
  }

  cancel(): void {
    if (this.dirty) this.cancelOpen.set(true);
    else this.leave();
  }
  leave(): void {
    this.dirty = false;
    clearTimeout(this.autosaveTimer);
    void this.router.navigateByUrl("/resumes");
  }
  beforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty) event.preventDefault();
  }
}
