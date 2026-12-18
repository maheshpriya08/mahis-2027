import type { Workspace, WorkspaceModuleType } from "@/types/database";

export interface NavItem {
  label: string;
  href: string;
  iconName: string;
  group: "planning" | "personal" | "creative" | "workspace";
}

export const CORE_NAV_ITEMS: NavItem[] = [
  { label: "My Day", href: "/", iconName: "Sun", group: "planning" },
  { label: "Calendar", href: "/calendar", iconName: "CalendarDays", group: "planning" },
  { label: "Daily Planning", href: "/daily", iconName: "CheckSquare", group: "planning" },
  { label: "Monthly Planning", href: "/monthly", iconName: "CalendarRange", group: "planning" },
  { label: "Yearly 2027", href: "/yearly", iconName: "Target", group: "planning" },
  { label: "Habit Tracker", href: "/habits", iconName: "Flame", group: "planning" },
  { label: "Daily Routines", href: "/routines", iconName: "Clock", group: "planning" },
  { label: "Countdowns", href: "/countdowns", iconName: "Hourglass", group: "planning" },
  { label: "Daily Journal", href: "/journal", iconName: "BookText", group: "personal" },
  { label: "Motivational Quotes", href: "/quotes", iconName: "Quote", group: "personal" },
  { label: "Vision Board", href: "/vision-board", iconName: "Image", group: "creative" },
  { label: "Bucket List", href: "/bucket-list", iconName: "ListChecks", group: "creative" },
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

export function getWorkspaceHref(workspace: Workspace): string {
  if (workspace.module_type === "custom") {
    return `/workspaces/${workspace.slug}`;
  }
  return MODULE_ROUTE_MAP[workspace.module_type] || `/workspaces/${workspace.slug}`;
}
