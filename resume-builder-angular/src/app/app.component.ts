import { ChangeDetectionStrategy, Component, inject, signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { filter, map } from "rxjs";
import { AuthService } from "./core/auth.service";
import { StoreService } from "./core/store.service";
import { BrandMarkComponent, IconComponent, IconName } from "./ui/icon.component";
import { ButtonDirective, PopoverComponent } from "./ui/ui";

interface NavItem {
  label: string;
  href: string;
  icon: IconName;
}

@Component({
  selector: "app-root",
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BrandMarkComponent, IconComponent, ButtonDirective, PopoverComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./app.component.html",
})
export class AppComponent {
  readonly store = inject(StoreService);
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: location.pathname },
  );

  readonly settingsOpen = signal(false);
  readonly accountOpen = signal(false);

  readonly settingsNav: NavItem[] = [
    { label: "Skill settings", href: "/settings/skills", icon: "skills" },
    { label: "Project settings", href: "/settings/projects", icon: "projects" },
    { label: "Responsibilities", href: "/settings/responsibilities", icon: "summary" },
  ];

  readonly masterNav: NavItem[] = [
    { label: "Templates", href: "/masters/templates", icon: "template" },
    { label: "Skills", href: "/masters/skills", icon: "skills" },
    { label: "Projects", href: "/masters/projects", icon: "projects" },
    { label: "Summaries", href: "/masters/summaries", icon: "summary" },
  ];

  readonly mainNav: NavItem[] = [
    { label: "Resume", href: "/resumes", icon: "resume" },
  ];

  isLogin(): boolean {
    return this.url().startsWith("/login");
  }

  signOut(): void {
    this.auth.signOut();
    this.accountOpen.set(false);
  }

  resetData(): void {
    this.accountOpen.set(false);
    void this.store.resetData();
  }
}
