import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { SearchClient, type SearchableItem } from "@/components/planner/search-client";

export const dynamic = "force-dynamic";

export default async function SearchPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [
    tasksRes,
    eventsRes,
    goalsRes,
    habitsRes,
    journalRes,
    contentRes,
    readingRes,
    financeRes,
    bucketRes,
    wsItemsRes,
  ] = await Promise.all([
    supabase.from("tasks").select("id,title,description,context").eq("user_id", userId),
    supabase.from("calendar_events").select("id,title,description,event_date").eq("user_id", userId),
    supabase.from("goals").select("id,title,description,scope").eq("user_id", userId),
    supabase.from("habits").select("id,name,category").eq("user_id", userId),
    supabase.from("journal_entries").select("id,title,content,entry_date").eq("user_id", userId),
    supabase.from("content_items").select("id,title,idea,status").eq("user_id", userId),
    supabase.from("reading_items").select("id,title,author,status").eq("user_id", userId),
    supabase.from("finance_records").select("id,title,amount,record_date").eq("user_id", userId),
    supabase.from("bucket_list_items").select("id,title,description,category").eq("user_id", userId),
    supabase.from("workspace_items").select("id,title,description,workspace_id").eq("user_id", userId),
  ]);

  const items: SearchableItem[] = [];

  (tasksRes.data || []).forEach((t) =>
    items.push({
      id: t.id,
      module: "Tasks",
      title: t.title,
      subtitle: t.description || t.context,
      href:
        t.context === "phd"
          ? "/phd"
          : t.context === "study"
          ? "/study"
          : t.context === "personal"
          ? "/personal"
          : "/daily",
    })
  );

  (eventsRes.data || []).forEach((e) =>
    items.push({
      id: e.id,
      module: "Events",
      title: e.title,
      subtitle: `${e.event_date} ${e.description ? `• ${e.description}` : ""}`,
      href: "/calendar",
    })
  );

  (goalsRes.data || []).forEach((g) =>
    items.push({
      id: g.id,
      module: "Goals",
      title: g.title,
      subtitle: g.description || g.scope,
      href: g.scope === "monthly" ? "/monthly" : g.scope === "self_development" ? "/self-development" : "/yearly",
    })
  );

  (habitsRes.data || []).forEach((h) =>
    items.push({
      id: h.id,
      module: "Habits",
      title: h.name,
      subtitle: h.category,
      href: "/habits",
    })
  );

  (journalRes.data || []).forEach((j) =>
    items.push({
      id: j.id,
      module: "Journal",
      title: j.title || `Journal — ${j.entry_date}`,
      subtitle: j.content.slice(0, 120),
      href: "/journal",
    })
  );

  (contentRes.data || []).forEach((c) =>
    items.push({
      id: c.id,
      module: "Content",
      title: c.title,
      subtitle: `${c.status} ${c.idea ? `• ${c.idea}` : ""}`,
      href: "/content",
    })
  );

  (readingRes.data || []).forEach((r) =>
    items.push({
      id: r.id,
      module: "Reading",
      title: r.title,
      subtitle: `${r.author || "Unknown"} • ${r.status}`,
      href: "/reading",
    })
  );

  (financeRes.data || []).forEach((f) =>
    items.push({
      id: f.id,
      module: "Finance",
      title: f.title,
      subtitle: `₹${f.amount} • ${f.record_date}`,
      href: "/finance",
    })
  );

  (bucketRes.data || []).forEach((b) =>
    items.push({
      id: b.id,
      module: "Bucket List",
      title: b.title,
      subtitle: b.category || b.description,
      href: "/bucket-list",
    })
  );

  (wsItemsRes.data || []).forEach((w) =>
    items.push({
      id: w.id,
      module: "Workspaces",
      title: w.title,
      subtitle: w.description,
      href: "/settings/workspaces",
    })
  );

  return <SearchClient items={items} />;
}
