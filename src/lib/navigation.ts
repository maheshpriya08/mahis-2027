import type { Workspace, WorkspaceModuleType } from "@/types/database";

export interface NavItem {
  label: string;
  href: string;
  iconName: string;
  group: "planning" | "personal" | "creative" | "workspace";
}

// Only these core destinations appear in the primary navigation. Hidden routes
// remain registered and their underlying records are not touched.
export const CORE_NAV_ITEMS: NavItem[] = [
  { label: "Today", href: "/", iconName: "Sun", group: "planning" },
  { label: "Daily Journal", href: "/journal", iconName: "BookText", group: "planning" },
  { label: "Habit Tracker", href: "/habits", iconName: "Flame", group: "planning" },
  { label: "Daily Planning", href: "/daily", iconName: "CheckSquare", group: "planning" },
  { label: "Monthly Planning", href: "/monthly", iconName: "CalendarRange", group: "planning" },
  { label: "Daily Routines", href: "/routines", iconName: "Clock", group: "planning" },
  { label: "Countdowns", href: "/countdowns", iconName: "Hourglass", group: "planning" },
  { label: "Motivational Quotes", href: "/quotes", iconName: "Quote", group: "personal" },
  { label: "My Manifestations 2027", href: "/vision-board", iconName: "Image", group: "creative" },
];

export const MODULE_ROUTE_MAP: Record<WorkspaceModuleType, string> = {
  personal: "/personal",
  phd: "/phd",
  study: "/study",
  finance: "/finance",
  health: "/health",
  content: "/content",
  reading: "/reading",
  self_development: "/self-development",
  custom: "/workspaces",
};

const SELECTED_WORKSPACE_MODULES = new Set<WorkspaceModuleType>([
  "personal", "phd", "study", "finance", "content", "reading",
]);

export function isSelectedWorkspace(workspace: Workspace): boolean {
  return SELECTED_WORKSPACE_MODULES.has(workspace.module_type) || (workspace.module_type === "custom" && (workspace.slug === "my-apps" || workspace.name.trim().toLowerCase() === "my apps"));
}

export function getWorkspaceLabel(workspace: Workspace): string {
  const labels: Partial<Record<WorkspaceModuleType, string>> = {
    personal: "Personal",
    phd: "PhD & Research",
    study: "Study & Learning",
    finance: "Finance",
    content: "Content Creation",
    reading: "Reading",
  };
  return labels[workspace.module_type] ?? workspace.name;
}

export function getWorkspaceHref(workspace: Workspace): string {
  if (workspace.module_type === "custom") {
    return `/workspaces/${workspace.slug}`;
  }
  return MODULE_ROUTE_MAP[workspace.module_type] || `/workspaces/${workspace.slug}`;
}
