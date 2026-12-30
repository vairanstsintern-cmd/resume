import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from "@angular/core";
import { StoreService } from "../core/store.service";
import type { Resume } from "../core/types";
import { formatExperience } from "../core/utils";
import { UI } from "../ui/ui";
import { ComboboxComponent } from "./inputs";

const QUALIFICATIONS = [
  "MCA", "MBA", "M.Tech Software Engineering", "M.Sc Statistics", "B.E. Computer Science",
  "B.E. Electronics", "B.Tech Computer Science", "B.Tech Information Technology",
  "B.Sc Computer Science", "BCA", "Diploma in Computer Engineering",
];

@Component({
  selector: "app-step-basic",
  imports: [ComboboxComponent, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "flex flex-col gap-6" },
  template: `
    <div class="rounded-[8px] border border-line bg-white p-6 shadow-card">
      <h2 class="font-display text-base font-semibold text-ink-900">Basic information</h2>
      <p class="mb-6 mt-1 text-sm text-ink-500">Designation and experience are recorded against this client only.</p>

      <div class="grid gap-5 @[520px]:grid-cols-2">
        <app-field class="@[520px]:col-span-2" label="Employee" [required]="true" [error]="errors()['employeeId']"
          [hint]="employee() ? employee()!.code + ' · ' + employee()!.location : 'Pick the employee to build this resume from'">
          <app-combobox label="Select employee" [items]="employeeItems()" [value]="resume().employeeId"
            [invalid]="!!errors()['employeeId']" (picked)="selectEmployee($event)" />
        </app-field>

        <app-field label="Client" [required]="true" [error]="errors()['clientId']">
          <div class="flex items-center gap-2">
            <app-combobox class="min-w-0 flex-1" label="Select client" [items]="clientItems()" [value]="resume().clientId"
              [invalid]="!!errors()['clientId']" (picked)="patch.emit({ clientId: $event })" />
            <button appBtn tone="primary" type="button" aria-label="Add a new client" (click)="clientModal.set(true)"><app-icon name="plus" /></button>
          </div>
        </app-field>

        <app-field label="Qualification" forId="qualification">
          <select appInput id="qualification" #q (change)="patch.emit({ qualification: q.value })">
            <option value="" [selected]="!resume().qualification">Select qualification</option>
            @for (o of qualifications(); track o) { <option [value]="o" [selected]="o === resume().qualification">{{ o }}</option> }
          </select>
        </app-field>

        <app-field class="@[520px]:col-span-2" label="Designation for client" [required]="true" forId="designation" [error]="errors()['designation']"
          [hint]="employee() && employee()!.designation !== resume().designation ? 'Master designation: ' + employee()!.designation : 'Free text — this is what the client sees'">
          <input appInput id="designation" #d [value]="resume().designation" [invalid]="!!errors()['designation']"
            (input)="patch.emit({ designation: d.value })" placeholder="e.g. Senior React Developer" />
        </app-field>

        <app-field class="@[520px]:col-span-2" label="Relevant experience" [required]="true" [error]="errors()['experience']" [hint]="totalHint()">
          <div class="flex items-center gap-3">
            <input appInput type="number" min="0" max="50" aria-label="Experience years" class="!w-[76px] text-center" #y
              [value]="resume().experienceYears" (input)="patch.emit({ experienceYears: clamp(y.value, 50) })" />
            <span class="text-sm">Years</span>
            <input appInput type="number" min="0" max="11" aria-label="Experience months" class="!w-[76px] text-center" #m
              [value]="resume().experienceMonths" (input)="patch.emit({ experienceMonths: clamp(m.value, 11) })" />
            <span class="text-sm">Months</span>
          </div>
        </app-field>

        <app-field class="@[520px]:col-span-2" label="Experience shown on the resume" forId="experience-label" [hint]="labelHint()">
          <input appInput id="experience-label" #l [value]="resume().experienceLabel" (input)="patch.emit({ experienceLabel: l.value })" placeholder="e.g. 8+ Years" />
        </app-field>

        <app-field label="Status" forId="status">
          <select appInput id="status" #s (change)="setStatus(s.value)">
            @for (o of statuses; track o) { <option [value]="o" [selected]="o === resume().status">{{ o }}</option> }
          </select>
        </app-field>

        <app-field label="Submission date" forId="submitted" hint="Leave empty until the resume goes to the client">
          <input appInput id="submitted" type="date" #sd [value]="resume().submissionDate ?? ''" (input)="patch.emit({ submissionDate: sd.value || null })" />
        </app-field>
      </div>
    </div>

    @if (isNew()) {
      <p class="rounded-[8px] border border-brand-100 bg-brand-50 px-4 py-3 text-[13px] text-brand-800">
        The employee master record is never modified. This resume holds its own copy of every field.
      </p>
    }

    <app-modal [open]="clientModal()" heading="Add a client" description="New clients become available to every resume." (closed)="clientModal.set(false)">
      <div class="grid gap-4 pb-4">
        <app-field label="Client name" [required]="true" forId="new-client-name">
          <input appInput id="new-client-name" cdkFocusInitial #n [value]="clientNameDraft()" (input)="clientNameDraft.set(n.value)" placeholder="e.g. Vertex Financial" />
        </app-field>
        <app-field label="Industry" forId="new-client-industry">
          <input appInput id="new-client-industry" #ind [value]="industryDraft()" (input)="industryDraft.set(ind.value)" placeholder="e.g. Banking" />
        </app-field>
      </div>
      <ng-container modal-footer>
        <button appBtn type="button" (click)="clientModal.set(false)">Cancel</button>
        <button appBtn tone="primary" type="button" [disabled]="!clientNameDraft().trim()" (click)="saveClient()">Add client</button>
      </ng-container>
    </app-modal>
  `,
})
export class StepBasicComponent {
  private readonly store = inject(StoreService);
  readonly resume = input.required<Resume>();
  readonly errors = input.required<Record<string, string>>();
  readonly isNew = input(false);
  readonly patch = output<Partial<Resume>>();

  readonly clientModal = signal(false);
  readonly clientNameDraft = signal("");
  readonly industryDraft = signal("");
  readonly statuses = ["Draft", "Ready", "Submitted", "Archived"] as const;

  readonly employee = computed(() => this.store.employees().find((e) => e.id === this.resume().employeeId));
  readonly employeeItems = computed(() =>
    this.store.employees().map((e) => ({
      id: e.id,
      label: e.name,
      sub: `${e.code} · ${e.designation} · ${formatExperience(e.totalExperienceYears, e.totalExperienceMonths)}`,
    })),
  );
  readonly clientItems = computed(() => this.store.clients().map((c) => ({ id: c.id, label: c.name, sub: c.industry })));
  readonly qualifications = computed(() =>
    Array.from(new Set([...QUALIFICATIONS, this.resume().qualification].filter(Boolean))),
  );
  readonly totalHint = computed(() => {
    const e = this.employee();
    return e ? `Total at company: ${formatExperience(e.totalExperienceYears, e.totalExperienceMonths)}` : "";
  });
  readonly labelHint = computed(() => {
    const r = this.resume();
    return r.experienceLabel.trim()
      ? "Overrides the calculated value in the document"
      : `Leave empty to print “${formatExperience(r.experienceYears, r.experienceMonths)}”`;
  });

  clamp(value: string, max: number): number {
    const v = Number(value);
    return Number.isNaN(v) ? 0 : Math.min(max, Math.max(0, Math.trunc(v)));
  }
  setStatus(value: string): void {
    this.patch.emit({ status: value as Resume["status"] });
  }
  /** Snapshots the master record onto the resume; later master edits never flow back in. */
  selectEmployee(id: string): void {
    const e = this.store.employees().find((x) => x.id === id);
    if (!e) return;
    const r = this.resume();
    this.patch.emit({
      employeeId: e.id,
      employeeName: e.name,
      employeeCode: e.code,
      qualification: e.qualification,
      designation: r.designation || e.designation,
      experienceYears: r.experienceYears || e.totalExperienceYears,
      experienceMonths: r.experienceMonths || e.totalExperienceMonths,
      education: r.education || e.education,
      certifications: r.certifications.length ? r.certifications : [...e.certifications],
    });
  }
  saveClient(): void {
    if (!this.clientNameDraft().trim()) return;
    const created = this.store.createClient(this.clientNameDraft(), this.industryDraft() || "Not specified");
    this.patch.emit({ clientId: created.id });
    this.clientNameDraft.set("");
    this.industryDraft.set("");
    this.clientModal.set(false);
    this.store.notify("success", "Client added", `${created.name} is now available for every resume.`);
  }
}
