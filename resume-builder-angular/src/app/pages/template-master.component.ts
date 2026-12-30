import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { TEMPLATE_PLACEHOLDERS } from "../core/docx";
import { StoreService } from "../core/store.service";
import type { ResumeTemplate } from "../core/types";
import { bytes, formatDateTime } from "../core/utils";
import { UI } from "../ui/ui";

@Component({
  selector: "app-template-master",
  imports: [...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header heading="Resume templates" subtitle="Recruiters manage content; the template manages design.">
      <button appBtn tone="primary" type="button" (click)="openUpload()"><app-icon name="upload" />Upload template</button>
    </app-page-header>

    <div class="flex flex-col gap-6 px-4 py-8 md:px-8">
      <div class="overflow-x-auto rounded-[8px] border border-line bg-white shadow-card">
        <table class="w-full min-w-[880px] text-left text-[13px]">
          <thead><tr class="bg-line-soft">
            <th class="py-2.5 pl-6 pr-4 font-medium">Template name</th><th class="px-4 font-medium">Version</th><th class="px-4 font-medium">Status</th>
            <th class="px-4 font-medium">Source file</th><th class="px-4 font-medium">Used by</th><th class="px-4 font-medium">Uploaded</th><th class="pr-6 text-right font-medium">Actions</th>
          </tr></thead>
          <tbody>
            @for (t of rows(); track t.id) {
              <tr [class]="'border-b border-line ' + (t.status === 'Active' ? 'bg-success-bg/20' : '')">
                <td class="py-3 pl-6 pr-4">
                  <p class="font-display text-sm font-medium text-ink-900">{{ t.name }}</p>
                  <p class="text-xs text-ink-500">{{ t.layout === 'corporate-table' ? 'Table layout' : 'Flowing layout' }}{{ t.supersededBy ? ' · superseded' : '' }}</p>
                </td>
                <td class="px-4">v{{ t.version }}</td>
                <td class="px-4"><app-status-pill [status]="t.status" /></td>
                <td class="px-4"><p class="max-w-[200px] truncate">{{ t.fileName }}</p><p class="text-xs text-ink-500">{{ bytes(t.fileSize) }}</p></td>
                <td class="px-4">{{ t.used }} {{ t.used === 1 ? 'resume' : 'resumes' }}</td>
                <td class="px-4"><p>{{ formatDateTime(t.createdAt) }}</p><p class="text-xs text-ink-500">{{ t.uploadedBy }}</p></td>
                <td class="py-3 pr-6 text-right">
                  @if (t.status === 'Active') {
                    <span class="font-medium text-success-fg">Active</span>
                  } @else {
                    <button appBtn tone="outline-brand" size="sm" type="button" (click)="pending.set(t)">Activate</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <div class="rounded-[8px] border border-line bg-white p-6 shadow-card">
        <h2 class="font-display text-sm font-semibold text-ink-900">Placeholders the uploaded DOCX should use</h2>
        <ul class="mt-4 flex flex-wrap gap-1.5">
          @for (p of placeholders; track p) { <li class="rounded-[4px] border border-line bg-canvas px-2 py-1 font-mono text-xs">{{ p }}</li> }
        </ul>
        <p class="mt-4 rounded-[6px] bg-warn-bg px-3 py-2 text-xs text-warn-fg">
          Prototype limitation: only the file name and size are recorded by the dummy API. Downloads are generated from the layout chosen for each template.
        </p>
      </div>
    </div>

    <app-modal [open]="uploadOpen()" [wide]="true" heading="Upload a resume template" description="Uploading an existing name creates the next version." (closed)="uploadOpen.set(false)">
      <div class="grid gap-5 pb-4">
        <app-field label="DOCX file" [required]="true" forId="tpl-file" [error]="fileError()" hint="Up to 10 MB">
          <input id="tpl-file" type="file" accept=".docx" #f (change)="pickFile(f.files)" class="text-sm" />
        </app-field>
        <app-field label="Template name" [required]="true" forId="tpl-name" [hint]="versionHint()">
          <input appInput id="tpl-name" #n [value]="name()" (input)="name.set(n.value)" placeholder="e.g. Corporate Resume" />
        </app-field>
        <app-field label="Layout" forId="tpl-layout">
          <select appInput id="tpl-layout" #l (change)="setLayout(l.value)">
            <option value="corporate-table" [selected]="layout() === 'corporate-table'">Corporate — bordered table layout</option>
            <option value="modern-clean" [selected]="layout() === 'modern-clean'">Modern — flowing sections layout</option>
          </select>
        </app-field>
      </div>
      <ng-container modal-footer>
        <button appBtn type="button" (click)="uploadOpen.set(false)">Cancel</button>
        <button appBtn tone="primary" type="button" [disabled]="!file() || !name().trim()" (click)="upload()">Upload and activate</button>
      </ng-container>
    </app-modal>

    <app-modal [open]="pending() !== null" heading="Make this the active template?"
      description="It will be used for every new resume. Existing resumes keep their own version." (closed)="pending.set(null)">
      <ng-container modal-footer>
        <button appBtn type="button" (click)="pending.set(null)">Cancel</button>
        <button appBtn tone="primary" type="button" cdkFocusInitial (click)="activate()">Activate</button>
      </ng-container>
    </app-modal>
  `,
})
export class TemplateMasterComponent {
  private readonly store = inject(StoreService);
  readonly placeholders = TEMPLATE_PLACEHOLDERS;
  readonly bytes = bytes;
  readonly formatDateTime = formatDateTime;

  readonly uploadOpen = signal(false);
  readonly pending = signal<ResumeTemplate | null>(null);
  readonly name = signal("");
  readonly layout = signal<ResumeTemplate["layout"]>("corporate-table");
  readonly file = signal<File | null>(null);
  readonly fileError = signal("");

  readonly rows = computed(() =>
    [...this.store.templates()]
      .sort((a, b) => a.name.localeCompare(b.name) || b.version - a.version)
      .map((t) => ({
        ...t,
        used: this.store.resumes().filter((r) => r.templateId === t.id && r.templateVersion === t.version).length,
      })),
  );
  readonly versionHint = computed(() => {
    const key = this.name().toLowerCase().trim();
    const versions = this.store.templates().filter((t) => t.name.toLowerCase().trim() === key).map((t) => t.version);
    return versions.length ? `This will be saved as version ${Math.max(...versions) + 1}.` : "Reuse an existing name to add a version";
  });

  openUpload(): void {
    this.name.set("");
    this.layout.set("corporate-table");
    this.file.set(null);
    this.fileError.set("");
    this.uploadOpen.set(true);
  }
  setLayout(value: string): void {
    this.layout.set(value as ResumeTemplate["layout"]);
  }
  pickFile(files: FileList | null): void {
    const file = files?.[0] ?? null;
    this.file.set(null);
    this.fileError.set("");
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".docx")) {
      this.fileError.set("Upload a .docx file.");
    } else if (file.size > 10 * 1024 * 1024) {
      this.fileError.set("The file is larger than 10 MB.");
    } else {
      this.file.set(file);
      if (!this.name()) this.name.set(file.name.replace(/\.docx$/i, "").replace(/[-_]+/g, " ").trim());
    }
  }
  upload(): void {
    const file = this.file();
    if (!file || !this.name().trim()) return;
    const created = this.store.uploadTemplate({ name: this.name(), fileName: file.name, fileSize: file.size, layout: this.layout() });
    this.store.notify("success", `${created.name} v${created.version} uploaded`, "Saved and activated.");
    this.uploadOpen.set(false);
  }
  activate(): void {
    const t = this.pending();
    if (!t) return;
    this.store.activateTemplate(t.id);
    this.store.notify("success", `${t.name} v${t.version} activated`);
    this.pending.set(null);
  }
}
