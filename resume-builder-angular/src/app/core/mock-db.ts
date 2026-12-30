/* ============================================================
   The dummy backend: a tiny REST database kept in localStorage.
   Framework-free on purpose, so the Angular interceptor is only
   a thin HTTP shell around it.
   ============================================================ */
import { createInitialState } from "./seed";
import type { ResumeTemplate, StoreState } from "./types";

export type Database = Omit<StoreState, "toasts">;
export type CollectionName = keyof Database;

export interface MockResponse {
  status: number;
  body: unknown;
}

const STORAGE_KEY = "resume_builder_angular_db_v1";

/** Demo account accepted by POST /api/auth/login. Not a real credential. */
export const DEMO_USER = { email: "demo@shenll.com", password: "demo123", name: "Demo Recruiter" };

const ROUTES: Record<string, CollectionName> = {
  employees: "employees",
  clients: "clients",
  skills: "skills",
  projects: "projects",
  summaries: "summaries",
  "responsibility-groups": "responsibilityGroups",
  templates: "templates",
  resumes: "resumes",
};

type Row = { id: string };

let cache: Database | null = null;

function fresh(): Database {
  const { toasts: _toasts, ...data } = createInitialState();
  return structuredClone(data);
}

function read(): Database {
  if (cache) return cache;
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Database;
      if (Object.values(ROUTES).every((key) => Array.isArray(parsed[key]))) {
        cache = parsed;
        return cache;
      }
    }
  } catch {
    // Corrupted or unavailable storage: start again from the seed.
  }
  cache = fresh();
  return cache;
}

function write(db: Database): void {
  cache = db;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Quota or privacy mode: keep the in-memory copy.
  }
}

const ok = (body: unknown, status = 200): MockResponse => ({ status, body: structuredClone(body) });
const fail = (status: number, message: string): MockResponse => ({ status, body: { message } });

export function handleRequest(method: string, url: string, body: unknown): MockResponse {
  const path = url.split("?")[0]!.replace(/^.*?\/api\//, "");
  const [resource = "", id, action] = path.split("/").map(decodeURIComponent);
  const db = read();

  if (resource === "bootstrap" && method === "GET") return ok(db);

  if (resource === "reset" && method === "POST") {
    write(fresh());
    return ok(read());
  }

  if (resource === "auth" && id === "login" && method === "POST") {
    const { email, password } = (body ?? {}) as { email?: string; password?: string };
    if (email?.trim().toLowerCase() === DEMO_USER.email && password === DEMO_USER.password) {
      return ok({ token: "dummy-token", user: { email: DEMO_USER.email, name: DEMO_USER.name } });
    }
    return fail(401, "That email and password do not match the demo account.");
  }

  const key = ROUTES[resource];
  if (!key) return fail(404, `Unknown endpoint /api/${path}`);
  const rows = db[key] as Row[];
  const save = (next: Row[]) => write({ ...db, [key]: next });

  if (key === "templates" && method === "POST" && id && action === "activate") {
    if (!rows.some((r) => r.id === id)) return fail(404, "Template not found");
    const now = new Date().toISOString();
    save(
      (rows as ResumeTemplate[]).map((t) => ({
        ...t,
        status: t.id === id ? "Active" : "Inactive",
        updatedAt: t.id === id ? now : t.updatedAt,
      })),
    );
    return ok(read().templates);
  }

  switch (method) {
    case "GET": {
      if (!id) return ok(rows);
      const found = rows.find((r) => r.id === id);
      return found ? ok(found) : fail(404, "Record not found");
    }
    case "POST": {
      const row = structuredClone(body) as Row;
      if (!row?.id) return fail(400, "A record needs an id");
      if (rows.some((r) => r.id === row.id)) return fail(409, "That id already exists");
      if (key === "templates") {
        // Only one template is active; the previous version is retained.
        const created = row as ResumeTemplate;
        const sameName = (rows as ResumeTemplate[])
          .filter((t) => t.name.toLowerCase().trim() === created.name.toLowerCase().trim())
          .sort((a, b) => b.version - a.version);
        save([
          ...(rows as ResumeTemplate[]).map((t) => ({
            ...t,
            status: "Inactive" as const,
            supersededBy: t.id === sameName[0]?.id ? created.id : t.supersededBy,
          })),
          created,
        ]);
      } else {
        save(key === "resumes" ? [row, ...rows] : [...rows, row]);
      }
      return ok(row, 201);
    }
    case "PUT": {
      if (!id) return fail(400, "Missing id");
      const row = { ...(structuredClone(body) as object), id } as Row;
      const exists = rows.some((r) => r.id === id);
      save(exists ? rows.map((r) => (r.id === id ? row : r)) : [row, ...rows]);
      return ok(row, exists ? 200 : 201);
    }
    case "DELETE": {
      save(rows.filter((r) => r.id !== id));
      return ok(null);
    }
    default:
      return fail(405, "Method not allowed");
  }
}
