import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { RouterLink } from "@angular/router";
import { UI } from "../ui/ui";

@Component({
  selector: "app-placeholder",
  imports: [RouterLink, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header [heading]="heading()" [subtitle]="blurb()" />
    <div class="px-4 py-8 md:px-8">
      <div class="flex flex-col items-center gap-4 rounded-[8px] border border-dashed border-line bg-white px-6 py-20 text-center">
        <p class="font-display text-base font-semibold text-ink-900">Outside this module</p>
        <p class="max-w-md text-sm text-ink-500">{{ heading() }} belongs to another part of the product. This app covers the Resume Builder module only.</p>
        <a appBtn routerLink="/resumes">Go to Resumes</a>
      </div>
    </div>
  `,
})
export class PlaceholderComponent {
  /* Bound from route data via withComponentInputBinding. */
  readonly heading = input("");
  readonly blurb = input("");
}

@Component({
  selector: "app-not-found",
  imports: [RouterLink, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center" },
  template: `
    <p class="font-display text-5xl font-semibold text-ink-300">404</p>
    <h1 class="font-display text-xl font-semibold text-ink-900">This page does not exist</h1>
    <a appBtn tone="primary" routerLink="/resumes">Back to resumes</a>
  `,
})
export class NotFoundComponent {}
