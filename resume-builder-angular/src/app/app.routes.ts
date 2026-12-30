import type { Routes } from "@angular/router";
import { ResumeBuilderComponent } from "./builder/resume-builder.component";
import { LoginComponent } from "./pages/login.component";
import { ProjectMasterComponent } from "./pages/project-master.component";
import { NotFoundComponent, PlaceholderComponent } from "./pages/placeholder.component";
import { ResponsibilitiesComponent } from "./pages/responsibilities.component";
import { ResumeListComponent } from "./pages/resume-list.component";
import { ResumeViewComponent } from "./pages/resume-view.component";
import { SettingsProjectsComponent } from "./pages/settings-projects.component";
import { SettingsSkillsComponent } from "./pages/settings-skills.component";
import { SkillMasterComponent } from "./pages/skill-master.component";
import { SummaryMasterComponent } from "./pages/summary-master.component";
import { TemplateMasterComponent } from "./pages/template-master.component";

const placeholder = (path: string, heading: string, blurb: string) => ({
  path,
  component: PlaceholderComponent,
  data: { heading, blurb },
});

export const routes: Routes = [
  { path: "", pathMatch: "full", redirectTo: "resumes" },
  { path: "login", component: LoginComponent },
  { path: "resumes", component: ResumeListComponent },
  { path: "resumes/create", component: ResumeBuilderComponent },
  { path: "resumes/:id/edit", component: ResumeBuilderComponent },
  { path: "resumes/:id/view", component: ResumeViewComponent },
  { path: "masters/templates", component: TemplateMasterComponent },
  { path: "masters/skills", component: SkillMasterComponent },
  { path: "masters/projects", component: ProjectMasterComponent },
  { path: "masters/summaries", component: SummaryMasterComponent },
  { path: "settings/skills", component: SettingsSkillsComponent },
  { path: "settings/projects", component: SettingsProjectsComponent },
  { path: "settings/responsibilities", component: ResponsibilitiesComponent },
  placeholder("settings", "Settings", "Workspace configuration"),
  placeholder("help", "Help", "Product guides and support"),
  placeholder("dashboard", "Dashboard", "Delivery and staffing overview"),
  placeholder("task", "Task", "Team task tracking"),
  placeholder("reports", "Reports", "Operational reporting"),
  placeholder("candidate", "Candidate", "External candidate pipeline"),
  placeholder("employee", "Employee", "Employee master records"),
  placeholder("projects", "Projects", "Company project records"),
  placeholder("projects/clients", "Clients", "Client accounts and contacts"),
  { path: "**", component: NotFoundComponent },
];
