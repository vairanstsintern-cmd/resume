import { HttpErrorResponse } from "@angular/common/http";
import { ChangeDetectionStrategy, Component, inject, signal } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { AuthService } from "../core/auth.service";
import { DEMO_USER } from "../core/mock-db";
import { BrandMarkComponent } from "../ui/icon.component";
import { UI } from "../ui/ui";

@Component({
  selector: "app-login",
  imports: [RouterLink, BrandMarkComponent, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "block min-h-screen bg-canvas" },
  template: `
    <div class="mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-16">
      <section class="order-2 lg:order-1">
        <div class="flex items-center gap-2.5">
          <app-brand-mark [size]="34" />
          <span class="font-display text-base font-semibold text-ink-900">Shenll</span>
        </div>
        <h1 class="mt-7 font-display text-3xl font-semibold text-ink-900 sm:text-[40px]">Resume Builder</h1>
        <p class="mt-3 max-w-md text-[15px] leading-relaxed text-ink-600">
          Take an employee's existing profile, tailor it to one client's requirement, and download a formatted resume.
        </p>
        <ul class="mt-8 grid max-w-md gap-3">
          @for (f of features; track f.title) {
            <li class="flex gap-3">
              <span class="flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-line bg-white text-brand-600"><app-icon [name]="f.icon" /></span>
              <div>
                <p class="font-display text-[13px] font-semibold text-ink-900">{{ f.title }}</p>
                <p class="mt-0.5 text-[13px] leading-relaxed text-ink-600">{{ f.detail }}</p>
              </div>
            </li>
          }
        </ul>
      </section>

      <section class="order-1 w-full lg:order-2">
        <div class="rounded-[12px] border border-line bg-white p-6 shadow-raised sm:p-7">
          <h2 class="font-display text-lg font-semibold text-ink-900">Sign in</h2>
          <form class="mt-6 grid gap-4" (submit)="submit($event)">
            <app-field label="Email" [required]="true" forId="email">
              <input appInput id="email" type="email" autocomplete="username" #em [value]="email()" (input)="email.set(em.value)" />
            </app-field>
            <app-field label="Password" [required]="true" forId="password">
              <div class="relative">
                <input appInput id="password" [type]="reveal() ? 'text' : 'password'" autocomplete="current-password" #pw [value]="password()" (input)="password.set(pw.value)" />
                <button type="button" (click)="reveal.set(!reveal())" [attr.aria-label]="reveal() ? 'Hide password' : 'Show password'"
                  class="absolute right-2 top-1/2 -translate-y-1/2 text-ink-500"><app-icon [name]="reveal() ? 'eye-off' : 'eye'" /></button>
              </div>
            </app-field>
            @if (error()) {
              <p role="alert" class="rounded-[6px] border border-danger-line bg-danger-soft px-3 py-2 text-[13px] text-danger">{{ error() }}</p>
            }
            <button appBtn tone="primary" size="lg" type="submit" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
            <a appBtn size="lg" routerLink="/resumes">Continue without signing in</a>
          </form>
          <p class="mt-6 rounded-[8px] border border-line bg-canvas px-3.5 py-3 text-[12px] text-ink-600">
            Demo account (dummy API): <strong>{{ demo.email }}</strong> / <strong>{{ demo.password }}</strong>
          </p>
        </div>
      </section>
    </div>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly demo = DEMO_USER;
  readonly email = signal(DEMO_USER.email);
  readonly password = signal("");
  readonly reveal = signal(false);
  readonly busy = signal(false);
  readonly error = signal("");

  readonly features = [
    { icon: "resume", title: "Client-specific resumes", detail: "Each resume holds its own copy of the profile." },
    { icon: "layers", title: "Reusable master libraries", detail: "Skills, projects and summaries are curated once." },
    { icon: "template", title: "Versioned templates", detail: "A resume stays locked to the template version it was approved under." },
  ] as const;

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.error.set("");
    if (!this.email().trim() || !this.password()) {
      this.error.set("Enter the email address and password.");
      return;
    }
    this.busy.set(true);
    try {
      await this.auth.signIn(this.email(), this.password());
      await this.router.navigateByUrl("/resumes");
    } catch (error) {
      this.error.set(error instanceof HttpErrorResponse ? error.error?.message ?? "Sign in failed." : "Sign in failed.");
    } finally {
      this.busy.set(false);
    }
  }
}
