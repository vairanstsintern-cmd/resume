# Shenll Resume Builder (Angular)

Angular 21 port of the React/Next.js app, running against a dummy API.

## Run

Needs Node 20.19+, 22.12+ or 24.

    npm install
    npm start

Then open http://localhost:4200.

Demo sign-in (optional): demo@shenll.com / demo123

## Dummy API

`src/app/core/mock-api.interceptor.ts` answers every `/api/` request from
`mock-db.ts`, which keeps its data in the browser's localStorage and adds
250 ms of latency.

| Method | Path |
|---|---|
| GET | /api/bootstrap |
| POST | /api/reset |
| POST | /api/auth/login |
| POST | /api/{resource} |
| PUT, DELETE | /api/{resource}/{id} |
| POST | /api/templates/{id}/activate |

Resources: clients, skills, projects, summaries, responsibility-groups,
templates, resumes.

To use a real backend, remove `mockApiInterceptor` in `src/main.ts` and serve
the same paths (the calls are all in `src/app/core/api.service.ts`). The demo
login is not real security.

## Differences from the React version

- Supabase and its sign-in are replaced by the dummy API.
- Drag handles reorder with arrow keys from the keyboard.
- Pagination shows "page / total".
- The template "View details" window and active-template notice are left out.
- An uploaded DOCX is remembered by name and size only.
- Some artwork, tooltips and styling are simpler.
- Playwright tests and Supabase migrations are not ported.
