import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { downloadResumeDocx } from "../core/docx";
import { convertResumeText, extractResumeText, matchResumeClient, matchResumeEmployee } from "../core/resume-import";
import { StoreService } from "../core/store.service";
import type { Resume } from "../core/types";
import { avatarTint, bytes, experienceText, formatDate, inBand, inDateRange, initials, matches } from "../core/utils";
import { UI } from "../ui/ui";
import { EMPTY_FILTERS, FilterPanelComponent, Filters, countActiveFilters } from "./filter-panel.component";

type SortKey = "employee" | "designation" | "experience" | "client" | "date" | "status";

@Component({
  selector: "app-resume-list",
  imports: [RouterLink, FilterPanelComponent, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    "(document:click)": "menu.set(null)",
    "(window:resize)": "menu.set(null)",
    "(window:scroll)": "menu.set(null)",
  },
  templateUrl: "./resume-list.component.html",
})
export class ResumeListComponent {
  readonly store = inject(StoreService);
  private readonly router = inject(Router);
  readonly formatDate = formatDate;
  readonly experienceText = experienceText;
  readonly initials = initials;
  readonly avatarTint = avatarTint;
  readonly bytes = bytes;

  readonly query = signal("");
  readonly filters = signal<Filters>(EMPTY_FILTERS);
  readonly sort = signal<{ key: SortKey; dir: "asc" | "desc" }>({ key: "date", dir: "desc" });
  readonly page = signal(1);
  readonly perPage = signal(10);
  readonly pendingDelete = signal<Resume | null>(null);
  readonly duplicateDraft = signal<Resume | null>(null);
  readonly duplicateSaving = signal(false);
  readonly downloadingId = signal<string | null>(null);
  readonly importOpen = signal(false);
  readonly importFile = signal<File | null>(null);
  readonly importFileError = signal("");
  readonly draggingImportFile = signal(false);
  readonly importing = signal(false);
  /** Row action menu, positioned against the viewport so the table cannot clip it. */
  readonly menu = signal<{ resume: Resume; top: number; left: number } | null>(null);

  readonly columns: { key: SortKey; label: string }[] = [
    { key: "employee", label: "Employee" },
    { key: "designation", label: "Designation" },
    { key: "experience", label: "Experience" },
    { key: "client", label: "Client" },
    { key: "date", label: "Date Submitted" },
    { key: "status", label: "Status" },
  ];

  readonly filtered = computed(() => {
    const q = this.query();
    const f = this.filters();
    const { key, dir } = this.sort();
    const sign = dir === "asc" ? 1 : -1;
    const years = (r: Resume) => r.experienceYears + r.experienceMonths / 12;
    const time = (r: Resume) => (r.submissionDate ? new Date(r.submissionDate).getTime() : 0);

    return this.store
      .resumes()
      .filter(
        (r) =>
          (matches(r.employeeName, q) || matches(this.clientName(r.clientId), q) ||
            matches(r.designation, q) || matches(r.employeeCode, q)) &&
          (!f.clientIds.length || f.clientIds.includes(r.clientId)) &&
          (!f.designations.length || f.designations.includes(r.designation)) &&
          (!f.bands.length || f.bands.some((b) => inBand(r.experienceYears, r.experienceMonths, b))) &&
          (!f.statuses.length || f.statuses.includes(r.status)) &&
          inDateRange(r.submissionDate, f.datePreset, f.dateFrom, f.dateTo),
      )
      .sort((a, b) => {
        switch (key) {
          case "employee": return a.employeeName.localeCompare(b.employeeName) * sign;
          case "designation": return a.designation.localeCompare(b.designation) * sign;
          case "experience": return (years(a) - years(b)) * sign;
          case "client": return this.clientName(a.clientId).localeCompare(this.clientName(b.clientId)) * sign;
          case "status": return a.status.localeCompare(b.status) * sign;
          default: return (time(a) - time(b)) * sign;
        }
      });
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.perPage())));
  readonly safePage = computed(() => Math.min(this.page(), this.totalPages()));
  readonly start = computed(() => (this.safePage() - 1) * this.perPage());
  readonly end = computed(() => Math.min(this.start() + this.perPage(), this.filtered().length));
  readonly rows = computed(() => this.filtered().slice(this.start(), this.end()));
  readonly isFiltered = computed(() => countActiveFilters(this.filters()) > 0 || this.query().trim().length > 0);

  clientName(id: string): string {
    return this.store.clients().find((c) => c.id === id)?.name ?? "—";
  }
  search(value: string): void {
    this.query.set(value);
    this.page.set(1);
  }
  applyFilters(filters: Filters): void {
    this.filters.set(filters);
    this.page.set(1);
  }
  reset(): void {
    this.query.set("");
    this.applyFilters(EMPTY_FILTERS);
  }
  setPerPage(value: string): void {
    this.perPage.set(Number(value));
    this.page.set(1);
  }
  toggleSort(key: SortKey): void {
    this.sort.update((s) => ({ key, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }));
    this.page.set(1);
  }
  openMenu(event: MouseEvent, resume: Resume): void {
    event.stopPropagation();
    if (this.menu()?.resume.id === resume.id) {
      this.menu.set(null);
      return;
    }
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const height = 172;
    const below = rect.bottom + height + 8 < window.innerHeight;
    this.menu.set({ resume, top: below ? rect.bottom + 6 : rect.top - height - 6, left: rect.right - 144 });
  }
  duplicate(resume: Resume): void {
    this.menu.set(null);
    this.duplicateDraft.set(this.store.prepareResumeDuplicate(resume.id));
  }
  async download(resume: Resume): Promise<void> {
    this.menu.set(null);
    this.downloadingId.set(resume.id);
    const template =
      this.store.templates().find((item) => item.id === resume.templateId && item.version === resume.templateVersion) ??
      this.store.activeTemplate();
    try {
      await downloadResumeDocx(resume, template, this.clientName(resume.clientId));
      this.store.notify("success", "Download started", `${template.name} v${template.version}`);
    } catch {
      this.store.notify("danger", "Download failed", "The document could not be generated. Try again.");
    } finally {
      this.downloadingId.set(null);
    }
  }
  openImport(): void {
    this.importFile.set(null);
    this.importFileError.set("");
    this.importOpen.set(true);
  }
  closeImport(): void {
    if (this.importing()) return;
    this.importOpen.set(false);
    this.importFile.set(null);
    this.importFileError.set("");
    this.draggingImportFile.set(false);
  }
  pickImportFile(files: FileList | null, input?: HTMLInputElement): void {
    const file = files?.[0] ?? null;
    this.importFile.set(null);
    this.importFileError.set("");
    if (input) input.value = "";
    if (!file) return;
    if (!/\.(docx|pdf)$/i.test(file.name)) {
      this.importFileError.set("Choose a DOCX or PDF file.");
    } else if (file.size > 10 * 1024 * 1024) {
      this.importFileError.set("The file is larger than 10 MB.");
    } else {
      this.importFile.set(file);
    }
  }
  onImportDragOver(event: DragEvent): void {
    event.preventDefault();
    this.draggingImportFile.set(true);
  }
  onImportDragLeave(): void {
    this.draggingImportFile.set(false);
  }
  onImportDrop(event: DragEvent): void {
    event.preventDefault();
    this.draggingImportFile.set(false);
    this.pickImportFile(event.dataTransfer?.files ?? null);
  }
  async importResume(): Promise<void> {
    const file = this.importFile();
    if (!file || this.importing()) return;

    this.importing.set(true);
    this.importFileError.set("");
    try {
      const text = await extractResumeText(file);
      const employee = matchResumeEmployee(text, this.store.employees());
      const client = matchResumeClient(text, this.store.clients());
      const template = this.store.activeTemplate();
      const resume = convertResumeText(text, employee, client.id, template.id, template.version);
      const saved = await this.store.persistResume(resume);
      this.closeImport();
      this.store.notify("success", "Resume imported as draft", `${saved.employeeName} — ${saved.designation}`);
      await this.router.navigate(["/resumes", saved.id, "edit"]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The file could not be converted. Check the file and try again.";
      this.importFileError.set(message);
      this.store.notify("danger", "Resume import failed", message);
    } finally {
      this.importing.set(false);
    }
  }
  updateDuplicate(patch: Partial<Resume>): void {
    this.duplicateDraft.update((draft) => draft ? { ...draft, ...patch } : draft);
  }
  selectDuplicateEmployee(id: string): void {
    const employee = this.store.employees().find((item) => item.id === id);
    if (!employee) return;
    this.updateDuplicate({
      employeeId: employee.id,
      employeeName: employee.name,
      employeeCode: employee.code,
      qualification: employee.qualification,
      designation: employee.designation,
      experienceYears: employee.totalExperienceYears,
      experienceMonths: employee.totalExperienceMonths,
      education: employee.education,
      certifications: [...employee.certifications],
    });
  }
  clamp(value: string, max: number): number {
    const number = Number(value);
    return Number.isNaN(number) ? 0 : Math.min(max, Math.max(0, Math.trunc(number)));
  }
  setDuplicateStatus(value: string): void {
    if (value === "Draft" || value === "Ready" || value === "Submitted" || value === "Archived") {
      this.updateDuplicate({ status: value });
    }
  }
  closeDuplicate(): void {
    if (!this.duplicateSaving()) this.duplicateDraft.set(null);
  }
  async saveDuplicate(): Promise<void> {
    const draft = this.duplicateDraft();
    if (!draft || this.duplicateSaving()) return;
    if (!draft.employeeId || !draft.clientId || !draft.designation.trim() ||
        (draft.experienceYears === 0 && draft.experienceMonths === 0)) {
      this.store.notify("danger", "Some details are missing", "Employee, client, designation and experience are required.");
      return;
    }

    this.duplicateSaving.set(true);
    try {
      const saved = await this.store.persistResume({ ...draft, updatedAt: new Date().toISOString() });
      this.duplicateDraft.set(null);
      this.store.notify("success", "Resume duplicated", saved.employeeName + " — " + saved.designation);
    } catch {
      this.store.notify("danger", "Save resume failed", "Your changes are still in the dialog. Try again.");
    } finally {
      this.duplicateSaving.set(false);
    }
  }
  confirmDelete(): void {
    const r = this.pendingDelete();
    if (!r) return;
    this.store.deleteResume(r.id);
    this.store.notify("success", "Resume deleted", "Employee, skill and project masters are unchanged.");
    this.pendingDelete.set(null);
  }
}
