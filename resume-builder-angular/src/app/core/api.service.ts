import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";
import type { Database } from "./mock-db";

export type Resource =
  | "clients"
  | "skills"
  | "projects"
  | "summaries"
  | "responsibility-groups"
  | "templates"
  | "resumes";

export interface Session {
  token: string;
  user: { email: string; name: string };
}

/** Every HTTP call the app makes goes through here. */
@Injectable({ providedIn: "root" })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = "/api";

  bootstrap() {
    return this.http.get<Database>(`${this.base}/bootstrap`);
  }
  reset() {
    return this.http.post<Database>(`${this.base}/reset`, {});
  }
  login(email: string, password: string) {
    return this.http.post<Session>(`${this.base}/auth/login`, { email, password });
  }
  create<T>(resource: Resource, row: T) {
    return this.http.post<T>(`${this.base}/${resource}`, row);
  }
  update<T>(resource: Resource, id: string, row: T) {
    return this.http.put<T>(`${this.base}/${resource}/${encodeURIComponent(id)}`, row);
  }
  remove(resource: Resource, id: string) {
    return this.http.delete<null>(`${this.base}/${resource}/${encodeURIComponent(id)}`);
  }
  activateTemplate(id: string) {
    return this.http.post(`${this.base}/templates/${encodeURIComponent(id)}/activate`, {});
  }
}
