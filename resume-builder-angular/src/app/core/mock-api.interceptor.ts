import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from "@angular/common/http";
import { Observable, delay, dematerialize, materialize, of, throwError } from "rxjs";
import { handleRequest } from "./mock-db";

/** Simulated network latency. Constant, so writes land in the order sent. */
const LATENCY_MS = 250;

/** Answers every /api/ request from the in-browser dummy database. */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith("/api/")) return next(req);

  const res = handleRequest(req.method, req.url, req.body);
  const result: Observable<HttpResponse<unknown>> =
    res.status < 400
      ? of(new HttpResponse({ status: res.status, body: res.body, url: req.url }))
      : throwError(() => new HttpErrorResponse({ status: res.status, error: res.body, url: req.url }));

  // materialize/dematerialize delays errors by the same amount as successes.
  return result.pipe(materialize(), delay(LATENCY_MS), dematerialize());
};
