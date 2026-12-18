"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  BookOpen,
  BookText,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Flame,
  GraduationCap,
  Heart,
  Hourglass,
  Image as ImageIcon,
  Layers,
  Library,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Plus,
  Quote,
  Search,
  Settings,
  Sparkles,
  Sun,
  Target,
  Wallet,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/providers/theme-provider";
import { usePwa } from "@/components/providers/pwa-provider";
import { createClient } from "@/lib/supabase/client";
import { CORE_NAV_ITEMS, getWorkspaceHref } from "@/lib/navigation";
import type { Profile, Workspace } from "@/types/database";

const ICON_MAP: Record<string, LucideIcon> = {
  Sun,
  CalendarDays,
  CheckSquare,
  CalendarRange,
  Target,
  Flame,
  Clock,
  Hourglass,
  BookText,
  Quote,
  Image: ImageIcon,
  ListChecks,
  Heart,
  GraduationCap,
  BookOpen,
  Wallet,
  Activity,
  Sparkles,
  Library,
  Compass,
  Layers,
  Settings,
};

function getIcon(name: string): LucideIcon {
  return ICON_MAP[name] || Sparkles;
}

interface AppShellProps {
  profile: Profile;
  initialWorkspaces: Workspace[];
  children: React.ReactNode;
  onOpenQuickAdd?: () => void;
  onOpenSearch?: () => void;
}

export function AppShell({
  profile,
  initialWorkspaces,
  children,
  onOpenQuickAdd,
  onOpenSearch,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme, toggleTheme } = useTheme();
  const { notificationPermission, requestNotificationPermission } = usePwa();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>(initialWorkspaces);

  // Sync theme preference from server profile on mount if no local override
  useEffect(() => {
    if (!window.localStorage.getItem("mahis-2027-theme") && profile.theme_preference) {
      setTheme(profile.theme_preference);
    }
  }, [profile.theme_preference, setTheme]);

  // Real-time workspace updates across devices/tabs
  useEffect(() => {
    setWorkspaces(initialWorkspaces);
  }, [initialWorkspaces]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel("workspaces-nav-sync")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workspaces",
          filter: `user_id=eq.${profile.user_id}`,
        },
        async () => {
          const { data } = await supabase
            .from("workspaces")
            .select("*")
            .eq("user_id", profile.user_id)
            .order("sort_order", { ascending: true });
          if (data) setWorkspaces(data as Workspace[]);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile.user_id]);

  // Keyboard shortcut Cmd/Ctrl + K for global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (onOpenSearch) {
          onOpenSearch();
        } else {
          router.push("/search");
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenSearch, router]);

  const visibleWorkspaces = useMemo(
    () => workspaces.filter((w) => w.is_visible),
    [workspaces]
  );

  const handleSignOut = async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/login");
    router.refresh();
  };

  const renderNavLink = (href: string, label: string, iconName: string, compact = false) => {
    const Icon = getIcon(iconName);
    const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
    return (
      <Link
        key={href + label}
        href={href}
        onClick={() => setMobileMenuOpen(false)}
        title={compact ? label : undefined}
        className={cn(
          "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all",
          active
            ? "bg-accent-soft text-rose shadow-xs"
            : "text-text-muted hover:bg-surface-muted hover:text-text",
          compact && "justify-center px-2"
        )}
      >
        <Icon className={cn("h-4 w-4 shrink-0", active && "text-rose")} />
        {!compact ? <span className="truncate">{label}</span> : null}
      </Link>
    );
  };

  const sidebarContent = (isCompact: boolean) => (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex items-center justify-between border-b border-border px-4 py-4",
          isCompact && "justify-center px-2"
        )}
      >
        <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-rose">
            <Heart className="h-4 w-4 fill-current" />
          </div>
          {!isCompact ? (
            <div className="min-w-0">
              <p className="truncate font-serif text-base font-semibold text-text">
                {profile.planner_name || "Mahi's 2027"}
              </p>
              <p className="truncate text-[11px] text-text-subtle">IST • 2027 Edition</p>
            </div>
          ) : null}
        </Link>
        {!isCompact ? (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Collapse sidebar"
            className="hidden rounded-lg p-1.5 text-text-subtle hover:bg-surface-muted hover:text-text lg:inline-flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {isCompact ? (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-text-subtle hover:bg-surface-muted hover:text-text"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : null}

        <div>
          {!isCompact ? (
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-text-subtle">
              2027 Planning
            </p>
          ) : null}
          <nav className="space-y-0.5">
            {CORE_NAV_ITEMS.filter((i) => i.group === "planning").map((item) =>
              renderNavLink(item.href, item.label, item.iconName, isCompact)
            )}
          </nav>
        </div>

        <div>
          {!isCompact ? (
            <div className="mb-1.5 flex items-center justify-between px-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-text-subtle">
                Workspaces
              </p>
              <Link
                href="/settings/workspaces"
                className="text-[10px] font-medium text-rose hover:underline"
              >
                Customize
              </Link>
            </div>
          ) : null}
          <nav className="space-y-0.5">
            {visibleWorkspaces.map((ws) =>
              renderNavLink(getWorkspaceHref(ws), ws.name, ws.icon, isCompact)
            )}
          </nav>
        </div>

        <div>
          {!isCompact ? (
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-text-subtle">
              Inspiration &amp; Life
            </p>
          ) : null}
          <nav className="space-y-0.5">
            {CORE_NAV_ITEMS.filter(
              (i) => i.group === "personal" || i.group === "creative"
            ).map((item) => renderNavLink(item.href, item.label, item.iconName, isCompact))}
          </nav>
        </div>
      </div>

      <div className="border-t border-border p-3 space-y-1">
        {renderNavLink("/settings", "Settings & Drive", "Settings", isCompact)}
        <button
          type="button"
          onClick={handleSignOut}
          className={cn(
            "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-text-muted transition-colors hover:bg-danger/10 hover:text-danger",
            isCompact && "justify-center px-2"
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCompact ? <span>Sign Out</span> : null}
        </button>
      </div>
    </div>
  );

  const mobileBottomItems = [
    { label: "My Day", href: "/", icon: Sun },
    { label: "Calendar", href: "/calendar", icon: CalendarDays },
    { label: "Daily", href: "/daily", icon: CheckSquare },
    { label: "Habits", href: "/habits", icon: Flame },
  ];

  return (
    <div className="flex min-h-screen bg-bg text-text">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-border bg-surface transition-all duration-200 lg:block",
          collapsed ? "w-[70px]" : "w-64"
        )}
      >
        {sidebarContent(collapsed)}
      </aside>

      {/* Mobile/Tablet Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 border-r border-border bg-surface shadow-card">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-text-subtle hover:bg-surface-muted"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent(false)}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-xl border border-border bg-surface-elevated p-2 text-text-muted hover:bg-surface-muted lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => (onOpenSearch ? onOpenSearch() : router.push("/search"))}
              className="flex items-center gap-2 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs text-text-muted transition-colors hover:border-border-strong hover:text-text sm:w-64"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-text-subtle" />
              <span className="truncate">Search 2027 planner...</span>
              <kbd className="ml-auto hidden rounded bg-surface-muted px-1.5 py-0.5 text-[10px] text-text-subtle sm:inline">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (onOpenQuickAdd ? onOpenQuickAdd() : router.push("/daily?quickAdd=1"))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-medium text-accent-foreground shadow-soft transition-colors hover:bg-accent-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Add</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (notificationPermission === "default") {
                  void requestNotificationPermission();
                } else {
                  router.push("/settings#notifications");
                }
              }}
              title={
                notificationPermission === "granted"
                  ? "Browser notifications enabled"
                  : notificationPermission === "denied"
                  ? "Browser notifications blocked in browser settings"
                  : "Enable browser notifications"
              }
              aria-label="Notification settings"
              className="rounded-xl border border-border bg-surface-elevated p-2 text-text-muted hover:bg-surface-muted hover:text-text"
            >
              <Bell
                className={cn(
                  "h-4 w-4",
                  notificationPermission === "granted" && "text-rose"
                )}
              />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Switch theme"
              className="rounded-xl border border-border bg-surface-elevated p-2 text-text-muted hover:bg-surface-muted hover:text-text"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              href="/settings"
              className="hidden items-center gap-2 rounded-xl border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-text hover:bg-surface-muted sm:flex"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-accent-soft text-[11px] font-semibold text-rose">
                {(profile.name || "M").slice(0, 1).toUpperCase()}
              </span>
              <span className="max-w-[90px] truncate">{profile.name}</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border bg-surface/95 px-2 py-2 backdrop-blur-md lg:hidden"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium transition-colors",
                active ? "text-rose" : "text-text-muted"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium text-text-muted"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
