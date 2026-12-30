import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { bootstrapApplication } from "@angular/platform-browser";
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from "@angular/router";
import { AppComponent } from "./app/app.component";
import { routes } from "./app/app.routes";
import { mockApiInterceptor } from "./app/core/mock-api.interceptor";

bootstrapApplication(AppComponent, {
  providers: [
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: "top" }),
    ),
    // Remove mockApiInterceptor to talk to a real backend.
    provideHttpClient(withInterceptors([mockApiInterceptor])),
  ],
}).catch((error) => console.error(error));
