import { Injectable, inject, signal } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { ApiService, Session } from "./api.service";

const KEY = "resume_builder_angular_session";

/** Optional demo sign-in; the app works without it. */
@Injectable({ providedIn: "root" })
export class AuthService {
  private readonly api = inject(ApiService);
  readonly user = signal<Session["user"] | null>(this.restore());

  async signIn(email: string, password: string): Promise<void> {
    const session = await firstValueFrom(this.api.login(email, password));
    this.user.set(session.user);
    try {
      localStorage.setItem(KEY, JSON.stringify(session.user));
    } catch {
      // Session simply will not survive a refresh.
    }
  }

  signOut(): void {
    this.user.set(null);
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nothing to clear.
    }
  }

  private restore(): Session["user"] | null {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as Session["user"]) : null;
    } catch {
      return null;
    }
  }
}
