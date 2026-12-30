import { DEFAULT_SECTIONS } from "./types";
import type { Client, Employee, Resume } from "./types";
import { uid } from "./utils";

type ResumeSectionKey = "summary" | "skills" | "experience" | "projects" | "education" | "certifications";
type ExtractedSections = Record<ResumeSectionKey | "other", string[]>;

const SECTION_HEADINGS: Array<[ResumeSectionKey, RegExp]> = [
  ["summary", /^(?:professional\s+)?(?:summary|profile|objective|career\s+overview)$/i],
  ["skills", /^(?:(?:technical|core|key)\s+)?skills?(?:\s+(?:and|&)\s+competencies)?$/i],
  ["experience", /^(?:(?:professional|work|employment|career)\s+)?experience(?:\s+history)?$/i],
  ["projects", /^(?:(?:key|selected|professional|academic)\s+)?projects?$/i],
  ["education", /^(?:education|academic\s+(?:background|qualifications?))$/i],
  ["certifications", /^(?:certifications?|licenses?|certifications?\s+and\s+licenses?)$/i],
];

function normalizeMatchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function containsWholePhrase(text: string, phrase: string): boolean {
  const normalizedPhrase = normalizeMatchText(phrase);
  return !!normalizedPhrase && ` ${normalizeMatchText(text)} `.includes(` ${normalizedPhrase} `);
}

export function matchResumeEmployee(text: string, employees: Employee[]): Employee {
  const codeMatches = employees.filter((employee) => containsWholePhrase(text, employee.code));
  if (codeMatches.length === 1) return codeMatches[0];
  if (codeMatches.length > 1) {
    throw new Error("More than one employee code was found. Keep only the intended employee code in the resume.");
  }

  const nameMatches = employees.filter((employee) => containsWholePhrase(text, employee.name));
  if (nameMatches.length === 1) return nameMatches[0];
  if (nameMatches.length > 1) {
    throw new Error("More than one employee name was found. Include the intended employee's unique code in the resume.");
  }
  throw new Error("Could not match an employee. Include an existing employee's full name or code in the resume.");
}

export function matchResumeClient(text: string, clients: Client[]): Client {
  const matches = clients.filter((client) => containsWholePhrase(text, client.name));
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) {
    throw new Error("More than one client name was found. Keep only the intended client name in the resume.");
  }
  throw new Error("Could not match a client. Include an existing client's full name in the resume.");
}

export async function extractResumeText(file: File): Promise<string> {
  let extracted = "";
  if (/\.docx$/i.test(file.name)) {
    const mammoth = await import("mammoth");
    const result = await mammoth.default.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    extracted = result.value;
  } else if (/\.pdf$/i.test(file.name)) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    const document = await loadingTask.promise;
    try {
      const pages: string[] = [];
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
        const page = await document.getPage(pageNumber);
        const content = await page.getTextContent();
        const lines: Array<{ y: number; text: string }> = [];
        for (const item of content.items) {
          if (!("str" in item) || !item.str.trim()) continue;
          const y = item.transform[5];
          const line = lines.find((candidate) => Math.abs(candidate.y - y) < 2);
          if (line) line.text += ` ${item.str}`;
          else lines.push({ y, text: item.str });
        }
        pages.push(lines.sort((a, b) => b.y - a.y).map((line) => line.text).join("\n"));
      }
      extracted = pages.join("\n");
    } finally {
      await loadingTask.destroy();
    }
  } else {
    throw new Error("Choose a DOCX or PDF file.");
  }

  const text = extracted.replace(/\u00a0/g, " ").replace(/\r\n?/g, "\n").trim();
  if (!text) {
    throw new Error("No selectable text was found. Scanned or image-only resumes are not supported.");
  }
  return text;
}

function readSections(text: string): ExtractedSections {
  const sections: ExtractedSections = {
    summary: [],
    skills: [],
    experience: [],
    projects: [],
    education: [],
    certifications: [],
    other: [],
  };
  let active: keyof ExtractedSections = "other";

  for (const rawLine of text.split("\n")) {
    const line = rawLine.replace(/^\s*(?:[•●▪◦*-]|\d+[.)])\s*/, "").trim();
    if (!line) continue;
    const heading = line.replace(/:$/, "").trim();
    const match = SECTION_HEADINGS.find(([, pattern]) => pattern.test(heading));
    if (match) {
      active = match[0];
      continue;
    }
    const inline = SECTION_HEADINGS.find(([, pattern]) => {
      const colon = line.indexOf(":");
      return colon > 0 && pattern.test(line.slice(0, colon).trim());
    });
    if (inline) {
      active = inline[0];
      const value = line.slice(line.indexOf(":") + 1).trim();
      if (value) sections[active].push(value);
      continue;
    }
    sections[active].push(line);
  }
  return sections;
}

function sectionLines(lines: string[]): string[] {
  return lines.map((line) => line.replace(/^\s*(?:[•●▪◦*-]|\d+[.)])\s*/, "").trim()).filter(Boolean);
}

function toSummaryBlocks(lines: string[]) {
  return sectionLines(lines).map((text) => ({ id: uid("rsb"), sourceId: null, text }));
}

function toSkills(lines: string[]) {
  const categories = new Map<string, string[]>();
  for (const line of sectionLines(lines)) {
    const colon = line.indexOf(":");
    const category = colon > 0 && colon < 60 ? line.slice(0, colon).trim() : "Imported Skills";
    const values = (colon > 0 && colon < 60 ? line.slice(colon + 1) : line)
      .split(/[,;|·]/)
      .map((skill) => skill.trim())
      .filter(Boolean);
    if (values.length) categories.set(category, [...(categories.get(category) ?? []), ...values]);
  }
  return Array.from(categories, ([category, skills]) => ({
    id: uid("rsg"),
    category,
    skills: [...new Set(skills)],
  }));
}

function toExperience(lines: string[]) {
  const entries: Resume["experience"] = [];
  const unstructured: string[] = [];
  const periodPattern = /\b(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:present|current|(?:19|20)\d{2})\b/i;
  for (const line of sectionLines(lines)) {
    const period = line.match(periodPattern)?.[0] ?? "";
    if (!period) {
      unstructured.push(line);
      continue;
    }
    const remaining = line.replace(period, "").replace(/^[\s|,–—-]+|[\s|,–—-]+$/g, "");
    const parts = remaining.split(/\s+[|•]\s+|,\s+/).filter(Boolean);
    entries.push({
      id: uid("rex"),
      role: parts[0] ?? "Imported experience",
      company: parts[1] ?? "",
      period,
      location: parts.slice(2).join(", "),
    });
  }
  return { entries, unstructured };
}

function toProjects(lines: string[]): Resume["projects"] {
  const content = sectionLines(lines);
  if (!content.length) return [];
  const [title, ...details] = content;
  return [{
    id: uid("rp"),
    sourceId: null,
    title,
    role: "",
    technologies: [],
    database: "",
    description: "",
    responsibilities: details.map((text) => ({ id: uid("rr"), text })),
  }];
}

export function convertResumeText(
  text: string,
  employee: Employee,
  clientId: string,
  templateId: string,
  templateVersion: number,
): Resume {
  const sections = readSections(text);
  const exp = toExperience(sections.experience);
  const fallbackSummary = [
    ...sectionLines(sections.other).filter((line) =>
      line !== employee.name && !/^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(line) && !/^\+?[\d ()-]{8,}$/.test(line),
    ),
    ...exp.unstructured.map((line) => `Experience: ${line}`),
  ];
  const yearMatch = text.match(/\b(\d{1,2})\+?\s*(?:years?|yrs?)(?:\s+(\d{1,2})\s*months?)?/i);
  const experienceYears = yearMatch ? Number(yearMatch[1]) : employee.totalExperienceYears;
  const experienceMonths = yearMatch?.[2] ? Math.min(11, Number(yearMatch[2])) : employee.totalExperienceMonths;
  const designation = text.match(/^(?:designation|role|position)\s*:\s*(.+)$/im)?.[1]?.trim() || employee.designation;
  const qualification = text.match(/^(?:qualification|degree)\s*:\s*(.+)$/im)?.[1]?.trim() || employee.qualification;
  const summary = toSummaryBlocks(sections.summary.length ? sections.summary : fallbackSummary);
  const skills = toSkills(sections.skills);
  const projects = toProjects(sections.projects);
  const certifications = sectionLines(sections.certifications);
  const education = sectionLines(sections.education).join("\n") || employee.education;
  const now = new Date().toISOString();
  const visible: Set<ResumeSectionKey> = new Set([
    ...(summary.length ? ["summary" as const] : []),
    ...(skills.length ? ["skills" as const] : []),
    ...(exp.entries.length ? ["experience" as const] : []),
    ...(projects.length ? ["projects" as const] : []),
    ...(education ? ["education" as const] : []),
    ...(certifications.length ? ["certifications" as const] : []),
  ]);

  return {
    id: uid("rs"),
    employeeId: employee.id,
    clientId,
    employeeName: employee.name,
    employeeCode: employee.code,
    qualification,
    designation,
    experienceYears,
    experienceMonths,
    experienceLabel: "",
    status: "Draft",
    submissionDate: null,
    templateId,
    templateVersion,
    summaryBlocks: summary,
    skillGroups: skills,
    experience: exp.entries,
    projects,
    education,
    certifications,
    sections: DEFAULT_SECTIONS.map((section) => ({
      ...section,
      visible: section.key === "employee" || visible.has(section.key as ResumeSectionKey),
    })),
    createdAt: now,
    updatedAt: now,
  };
}
