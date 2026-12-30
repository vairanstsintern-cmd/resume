import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { ResumeDocumentComponent } from "../builder/resume-document.component";
import { downloadResumeDocx } from "../core/docx";
import { StoreService } from "../core/store.service";
import type { Resume, ResumeTemplate } from "../core/types";
import { experienceText, formatDate, formatDateTime } from "../core/utils";
import { UI } from "../ui/ui";

@Component({
  selector: "app-resume-view",
  imports: [RouterLink, ResumeDocumentComponent, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (resume(); as r) {
      <app-page-header [heading]="r.employeeName" [subtitle]="r.designation + ' · ' + clientName()" backHref="/resumes">
        <button appBtn type="button" (click)="print()"><app-icon name="print" />Print</button>
        <a appBtn [routerLink]="['/resumes', r.id, 'edit']"><app-icon name="edit" />Edit</a>
        <button appBtn tone="primary" type="button" [disabled]="downloading()" (click)="download(r)">
          <app-icon name="download" />{{ downloading() ? 'Preparing…' : 'Download DOCX' }}
        </button>
        <button appBtn type="button" (click)="confirmDelete.set(true)"><app-icon name="trash" class="text-danger" />Delete</button>
      </app-page-header>

      <div class="no-print flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-line bg-white px-5 py-4">
        @for (m of meta(); track m.label) {
          <div>
            <p class="font-display text-[11px] font-medium uppercase tracking-wide text-ink-400">{{ m.label }}</p>
            <p class="mt-0.5 text-[13px] font-medium text-ink-800">{{ m.value }}</p>
          </div>
        }
        <app-status-pill class="ml-auto" [status]="r.status" />
      </div>

      <div class="px-5 py-4">
        @if (template().id !== store.activeTemplate().id) {
          <p class="no-print mb-4 rounded-[8px] border border-warn-bg bg-warn-bg/50 px-4 py-3 text-[13px] text-warn-fg">
            This resume was generated with <strong>{{ template().name }} v{{ template().version }}</strong>.
            The active template is now <strong>{{ store.activeTemplate().name }} v{{ store.activeTemplate().version }}</strong>.
            It renders on its original version so the submitted document stays reproducible.
          </p>
        }
        <div class="flex justify-center">
          <div class="print-page w-full max-w-[816px] overflow-hidden rounded-[8px] border border-line bg-white shadow-raised">
            <app-resume-document [resume]="r" [template]="template()" [clientName]="clientName()" />
          </div>
        </div>
      </div>

      <app-modal [open]="confirmDelete()" [danger]="true" heading="Delete this resume?"
        description="This removes the resume only. Master records and templates are not affected." (closed)="confirmDelete.set(false)">
        <ng-container modal-footer>
          <button appBtn type="button" (click)="confirmDelete.set(false)">Cancel</button>
          <button appBtn tone="danger" type="button" cdkFocusInitial (click)="remove(r)">Delete</button>
        </ng-container>
      </app-modal>
    } @else {
      <app-page-header heading="Resume not found" backHref="/resumes" />
      <p class="px-5 py-16 text-center text-sm text-ink-600">No resume with this id exists. It may have been deleted.</p>
    }
  `,
})
export class ResumeViewComponent {
  readonly store = inject(StoreService);
  private readonly router = inject(Router);
  /** Route parameter. */
  readonly id = input.required<string>();

  readonly confirmDelete = signal(false);
  readonly downloading = signal(false);
  readonly resume = computed(() => this.store.getResume(this.id()));

  /** The template version the resume was generated with, not whatever is active now. */
  readonly template = computed<ResumeTemplate>(() => {
    const r = this.resume();
    return (
      this.store.templates().find((t) => t.id === r?.templateId && t.version === r?.templateVersion) ??
      this.store.activeTemplate()
    );
  });
  readonly clientName = computed(
    () => this.store.clients().find((c) => c.id === this.resume()?.clientId)?.name ?? "—",
  );
  readonly meta = computed(() => {
    const r = this.resume();
    if (!r) return [];
    return [
      { label: "Employee ID", value: r.employeeCode },
      { label: "Qualification", value: r.qualification || "—" },
      { label: "Experience", value: experienceText(r) },
      { label: "Date submitted", value: formatDate(r.submissionDate) },
      { label: "Template", value: `${this.template().name} v${this.template().version}` },
      { label: "Last updated", value: formatDateTime(r.updatedAt) },
    ];
  });

  print(): void {
    window.print();
  }
  async download(r: Resume): Promise<void> {
    this.downloading.set(true);
    try {
      await downloadResumeDocx(r, this.template(), this.clientName());
      this.store.notify("success", "Download started", `${this.template().name} v${this.template().version}`);
    } catch {
      this.store.notify("danger", "Download failed", "The document could not be generated. Try again.");
    } finally {
      this.downloading.set(false);
    }
  }
  remove(r: Resume): void {
    this.confirmDelete.set(false);
    this.store.deleteResume(r.id);
    this.store.notify("success", "Resume deleted", "Master records are unchanged.");
    void this.router.navigateByUrl("/resumes");
  }
}
