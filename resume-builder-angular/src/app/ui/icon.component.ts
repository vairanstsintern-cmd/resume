import { ChangeDetectionStrategy, Component, input } from "@angular/core";

export type IconName =
  | "resume" | "template" | "skills" | "projects" | "summary" | "help" | "settings"
  | "search" | "filter" | "plus" | "edit" | "trash" | "eye" | "eye-off" | "download"
  | "upload" | "print" | "chevron-down" | "chevron-right" | "chevron-left" | "close"
  | "check" | "grip" | "sort" | "bell" | "mail" | "alert" | "info" | "layers"
  | "refresh" | "doc" | "more" | "copy";

/* Single-source icon set: stroke based, 24-grid, decorative by default. */
@Component({
  selector: "app-icon",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "inline-flex shrink-0", "aria-hidden": "true" },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      [attr.stroke-width]="stroke()" stroke-linecap="round" stroke-linejoin="round" focusable="false">
      @switch (name()) {
        @case ("resume") { <path d="M5 3h9l5 5v13H5z" /><path d="M14 3v5h5" /><circle cx="11" cy="12" r="2" /><path d="M8 18c0-1.7 1.3-3 3-3s3 1.3 3 3" /> }
        @case ("template") { <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M9 9v11" /> }
        @case ("skills") { <path d="M12 3l2.6 5.4 5.9.8-4.3 4.2 1 5.9L12 16.5 6.8 19.3l1-5.9L3.5 9.2l5.9-.8z" /> }
        @case ("projects") { <path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4" /><path d="M9 12h6M9 16h4" /> }
        @case ("summary") { <path d="M5 4h14v16l-3.5-2.5L12 20l-3.5-2.5L5 20z" /><path d="M9 9h6M9 12.5h4" /> }
        @case ("help") { <circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 1 1 3.6 2.3c-.7.4-1.2 1-1.2 1.8v.4" /><path d="M12 17.2h.01" /> }
        @case ("settings") { <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 4.6 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 11.5 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 19.4 11a2 2 0 1 1 0 4z" /> }
        @case ("search") { <circle cx="11" cy="11" r="7" /><path d="M16.5 16.5L21 21" /> }
        @case ("filter") { <path d="M3 6h18M7 12h10M10 18h4" /> }
        @case ("plus") { <path d="M12 5v14M5 12h14" /> }
        @case ("edit") { <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z" /><path d="M14.5 6.5l3 3" /> }
        @case ("trash") { <path d="M4 7h16" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /><path d="M6 7l1 13h10l1-13" /><path d="M10.5 11v6M13.5 11v6" /> }
        @case ("eye") { <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /> }
        @case ("eye-off") { <path d="M4 4l16 16" /><path d="M9.9 5.8A9.9 9.9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.4 3.3" /><path d="M6.3 7.9A16.7 16.7 0 0 0 2.5 12S6 18.5 12 18.5c1.3 0 2.5-.3 3.5-.8" /><path d="M9.9 10a3 3 0 0 0 4.2 4.2" /> }
        @case ("download") { <path d="M12 4v10" /><path d="M8 10.5l4 4 4-4" /><path d="M4.5 19h15" /> }
        @case ("upload") { <path d="M12 15V5" /><path d="M8 8.5l4-4 4 4" /><path d="M4.5 19h15" /> }
        @case ("print") { <path d="M7 9V4h10v5" /><rect x="4" y="9" width="16" height="7" rx="1.5" /><path d="M7 14h10v6H7z" /> }
        @case ("chevron-down") { <path d="M6 9.5l6 6 6-6" /> }
        @case ("chevron-right") { <path d="M9.5 6l6 6-6 6" /> }
        @case ("chevron-left") { <path d="M14.5 6l-6 6 6 6" /> }
        @case ("close") { <path d="M6 6l12 12M18 6L6 18" /> }
        @case ("check") { <path d="M5 12.5l4.5 4.5L19 7" /> }
        @case ("grip") {
          <g fill="currentColor" stroke="none">
            <circle cx="9" cy="6" r="1.5" /><circle cx="15" cy="6" r="1.5" /><circle cx="9" cy="12" r="1.5" />
            <circle cx="15" cy="12" r="1.5" /><circle cx="9" cy="18" r="1.5" /><circle cx="15" cy="18" r="1.5" />
          </g>
        }
        @case ("more") {
          <g fill="currentColor" stroke="none">
            <circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" />
          </g>
        }
        @case ("sort") { <path d="M8 9l4-4 4 4" /><path d="M8 15l4 4 4-4" /> }
        @case ("bell") { <path d="M18 15V10a6 6 0 1 0-12 0v5l-1.5 2.5h15z" /><path d="M9.5 20.5a2.6 2.6 0 0 0 5 0" /> }
        @case ("mail") { <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 7l8.5 6 8.5-6" /> }
        @case ("alert") { <path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /> }
        @case ("info") { <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /> }
        @case ("layers") { <path d="M12 3l9 4.5-9 4.5-9-4.5z" /><path d="M3 12.5l9 4.5 9-4.5" /><path d="M3 17l9 4.5 9-4.5" /> }
        @case ("refresh") { <path d="M20 11a8 8 0 1 0-2.3 6.3" /><path d="M20 4.5V11h-6.5" /> }
        @case ("doc") { <path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4" /><path d="M9 13h6M9 16.5h6M9 9.5h2" /> }
        @case ("copy") { <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /> }
      }
    </svg>
  `,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input(16);
  readonly stroke = input(1.6);
}

/** The company mark: a red angular monogram. */
@Component({
  selector: "app-brand-mark",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "inline-flex", "aria-hidden": "true" },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 40 40" fill="none" focusable="false">
      <path d="M4 31.5 17.2 6.5c.5-1 1.9-1 2.5-.1l4 6.6-9.4 18.5H4Z" fill="var(--color-accent-red)" />
      <path d="M20.8 31.5 26.4 20l9.6 11.5H20.8Z" fill="var(--color-accent-red)" opacity="0.72" />
    </svg>
  `,
})
export class BrandMarkComponent {
  readonly size = input(32);
}
