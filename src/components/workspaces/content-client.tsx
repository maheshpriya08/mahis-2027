"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  CalendarDays,
  Edit3,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import {
  formatISTDate,
  get2027Months,
  getMonthGridDatesIST,
  getTodayIST,
} from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { ContentAnalytics, ContentChannel, ContentItem } from "@/types/database";

type ContentTab = "pipeline" | "calendar" | "upcoming" | "published" | "drafts" | "analytics";

const DEFAULT_STATUSES = [
  "Idea",
  "Planning",
  "Script writing",
  "Production",
  "Editing",
  "Scheduled",
  "Published",
];

export function ContentClient({
  userId,
  initialChannels,
  initialItems,
  initialAnalytics,
}: {
  userId: string;
  initialChannels: ContentChannel[];
  initialItems: ContentItem[];
  initialAnalytics: ContentAnalytics[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const months2027 = useMemo(() => get2027Months(), []);

  const [channels, setChannels] = useState<ContentChannel[]>(initialChannels);
  const [items, setItems] = useState<ContentItem[]>(initialItems);
  const [analytics, setAnalytics] = useState<ContentAnalytics[]>(initialAnalytics);

  const [selectedChannelId, setSelectedChannelId] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<ContentTab>("pipeline");
  const [calendarMonth, setCalendarMonth] = useState(
    todayIST.startsWith("2027-") ? todayIST.slice(0, 7) : "2027-01"
  );

  // Channel Modal
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<ContentChannel | null>(null);
  const [chName, setChName] = useState("");
  const [chPlatform, setChPlatform] = useState("YouTube");
  const [chHandle, setChHandle] = useState("");
  const [chDesc, setChDesc] = useState("");
  const [chStatuses, setChStatuses] = useState(DEFAULT_STATUSES.join(", "));

  // Content Item Modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [itTitle, setItTitle] = useState("");
  const [itChannelId, setItChannelId] = useState("");
  const [itPlatform, setItPlatform] = useState("YouTube");
  const [itCategory, setItCategory] = useState("Tutorial");
  const [itIdea, setItIdea] = useState("");
  const [itScript, setItScript] = useState("");
  const [itCaption, setItCaption] = useState("");
  const [itHashtags, setItHashtags] = useState("");
  const [itDate, setItDate] = useState(todayIST);
  const [itStatus, setItStatus] = useState("Idea");
  const [itNotes, setItNotes] = useState("");

  // Manual Analytics Modal
  const [analyticsModalOpen, setAnalyticsModalOpen] = useState(false);
  const [anChannelId, setAnChannelId] = useState("");
  const [anItemId, setAnItemId] = useState("");
  const [anDate, setAnDate] = useState(todayIST);
  const [anViews, setAnViews] = useState(0);
  const [anLikes, setAnLikes] = useState(0);
  const [anComments, setAnComments] = useState(0);
  const [anShares, setAnShares] = useState(0);
  const [anFollowers, setAnFollowers] = useState(0);
  const [anNotes, setAnNotes] = useState("");

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === selectedChannelId) || null,
    [channels, selectedChannelId]
  );

  const availableStatuses = useMemo(() => {
    if (activeChannel?.statuses && activeChannel.statuses.length > 0) {
      return activeChannel.statuses;
    }
    return DEFAULT_STATUSES;
  }, [activeChannel]);

  const filteredItems = useMemo(
    () =>
      items.filter(
        (item) => selectedChannelId === "all" || item.channel_id === selectedChannelId
      ),
    [items, selectedChannelId]
  );

  const filteredAnalytics = useMemo(
    () =>
      analytics.filter(
        (a) => selectedChannelId === "all" || a.channel_id === selectedChannelId
      ),
    [analytics, selectedChannelId]
  );

  const upcomingItems = useMemo(
    () =>
      filteredItems.filter(
        (i) => i.status !== "Published" && i.planned_date && i.planned_date >= todayIST
      ),
    [filteredItems, todayIST]
  );

  const publishedItems = useMemo(
    () => filteredItems.filter((i) => i.status === "Published"),
    [filteredItems]
  );

  const draftItems = useMemo(
    () =>
      filteredItems.filter((i) =>
        ["Idea", "Planning", "Script writing", "Production", "Editing"].includes(i.status)
      ),
    [filteredItems]
  );

  const openChannelModal = (ch?: ContentChannel) => {
    if (ch) {
      setEditingChannel(ch);
      setChName(ch.name);
      setChPlatform(ch.platform);
      setChHandle(ch.handle);
      setChDesc(ch.description);
      setChStatuses((ch.statuses || DEFAULT_STATUSES).join(", "));
    } else {
      setEditingChannel(null);
      setChName("");
      setChPlatform("YouTube");
      setChHandle("");
      setChDesc("");
      setChStatuses(DEFAULT_STATUSES.join(", "));
    }
    setChannelModalOpen(true);
  };

  const handleSaveChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chName.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const parsedStatuses = chStatuses
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      user_id: userId,
      name: chName.trim(),
      platform: chPlatform.trim() || "YouTube",
      handle: chHandle.trim(),
      description: chDesc.trim(),
      statuses: parsedStatuses.length > 0 ? parsedStatuses : DEFAULT_STATUSES,
    };

    if (editingChannel) {
      const { data, error } = await supabase
        .from("content_channels")
        .update(payload)
        .eq("id", editingChannel.id)
        .select("*")
        .single();
      if (!error && data) {
        setChannels((prev) =>
          prev.map((c) => (c.id === editingChannel.id ? (data as ContentChannel) : c))
        );
        notify({ title: "Channel updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase
        .from("content_channels")
        .insert(payload)
        .select("*")
        .single();
      if (!error && data) {
        setChannels((prev) => [...prev, data as ContentChannel]);
        notify({ title: "Channel created", type: "success" });
      }
    }
    setChannelModalOpen(false);
  };

  const deleteChannel = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("content_channels").delete().eq("id", id);
    if (!error) {
      setChannels((prev) => prev.filter((c) => c.id !== id));
      if (selectedChannelId === id) setSelectedChannelId("all");
      notify({ title: "Channel deleted", type: "info" });
    }
  };

  const openItemModal = (item?: ContentItem, defaultDate?: string) => {
    if (item) {
      setEditingItem(item);
      setItTitle(item.title);
      setItChannelId(item.channel_id || "");
      setItPlatform(item.platform);
      setItCategory(item.category);
      setItIdea(item.idea);
      setItScript(item.script);
      setItCaption(item.caption);
      setItHashtags(item.hashtags);
      setItDate(item.planned_date || "");
      setItStatus(item.status);
      setItNotes(item.notes);
    } else {
      setEditingItem(null);
      setItTitle("");
      const ch = activeChannel || channels[0];
      setItChannelId(ch?.id || "");
      setItPlatform(ch?.platform || "YouTube");
      setItCategory("Educational");
      setItIdea("");
      setItScript("");
      setItCaption("");
      setItHashtags("");
      setItDate(defaultDate || todayIST);
      setItStatus(availableStatuses[0] || "Idea");
      setItNotes("");
    }
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itTitle.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      channel_id: itChannelId || null,
      title: itTitle.trim(),
      platform: itPlatform.trim(),
      category: itCategory.trim(),
      idea: itIdea.trim(),
      script: itScript.trim(),
      caption: itCaption.trim(),
      hashtags: itHashtags.trim(),
      planned_date: itDate || null,
      status: itStatus,
      notes: itNotes.trim(),
    };

    if (editingItem) {
      const { data, error } = await supabase
        .from("content_items")
        .update(payload)
        .eq("id", editingItem.id)
        .select("*")
        .single();
      if (!error && data) {
        setItems((prev) =>
          prev.map((x) => (x.id === editingItem.id ? (data as ContentItem) : x))
        );
        notify({ title: "Content item updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase
        .from("content_items")
        .insert(payload)
        .select("*")
        .single();
      if (!error && data) {
        setItems((prev) => [data as ContentItem, ...prev]);
        notify({ title: "Content item added", type: "success" });
      }
    }
    setItemModalOpen(false);
  };

  const deleteItem = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("content_items").delete().eq("id", id);
    if (!error) setItems((prev) => prev.filter((x) => x.id !== id));
  };

  const handleSaveAnalytics = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;

    const { data, error } = await supabase
      .from("content_analytics")
      .insert({
        user_id: userId,
        channel_id: anChannelId || activeChannel?.id || null,
        content_item_id: anItemId || null,
        recorded_date: anDate,
        views: Math.max(0, Number(anViews) || 0),
        likes: Math.max(0, Number(anLikes) || 0),
        comments: Math.max(0, Number(anComments) || 0),
        shares: Math.max(0, Number(anShares) || 0),
        followers_gained: Number(anFollowers) || 0,
        notes: anNotes.trim(),
      })
      .select("*")
      .single();

    if (!error && data) {
      setAnalytics((prev) => [...prev, data as ContentAnalytics]);
      setAnalyticsModalOpen(false);
      notify({ title: "Manual analytics recorded", type: "success" });
    }
  };

  const analyticsChartData = useMemo(
    () =>
      [...filteredAnalytics]
        .sort((a, b) => a.recorded_date.localeCompare(b.recorded_date))
        .map((a) => ({
          date: formatISTDate(a.recorded_date, "d MMM"),
          views: a.views,
          likes: a.likes,
          comments: a.comments,
        })),
    [filteredAnalytics]
  );

  const monthGrid = useMemo(() => getMonthGridDatesIST(calendarMonth), [calendarMonth]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Content Creation</h1>
          <p className="text-xs text-text-muted">
            Multi-channel content management, scripts, content calendar, pipeline &amp; manual
            analytics.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => openChannelModal()}>
            <Plus className="h-4 w-4" /> New Channel
          </Button>
          <Button size="sm" onClick={() => openItemModal()}>
            <Plus className="h-4 w-4" /> New Content Item
          </Button>
        </div>
      </div>

      {/* Channels Dashboard Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          className={cn(
            "cursor-pointer p-4 transition-all",
            selectedChannelId === "all" && "border-accent ring-1 ring-accent/40"
          )}
          onClick={() => setSelectedChannelId("all")}
        >
          <p className="text-xs text-text-muted">All Channels</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-rose">{items.length} items</p>
          <p className="text-[11px] text-text-subtle">{channels.length} channels active</p>
        </Card>
        {channels.map((ch) => {
          const chItems = items.filter((i) => i.channel_id === ch.id);
          const isSelected = selectedChannelId === ch.id;
          return (
            <Card
              key={ch.id}
              className={cn(
                "cursor-pointer p-4 transition-all",
                isSelected && "border-accent ring-1 ring-accent/40"
              )}
              onClick={() => setSelectedChannelId(ch.id)}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge variant="accent">{ch.platform}</Badge>
                  <p className="mt-1.5 font-serif text-lg font-semibold text-text">{ch.name}</p>
                  {ch.handle ? <p className="text-[11px] text-text-subtle">{ch.handle}</p> : null}
                </div>
                <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                  <Button size="icon" variant="ghost" onClick={() => openChannelModal(ch)}>
                    <Edit3 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteChannel(ch.id)}
                    className="text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <p className="mt-2 text-xs text-text-muted">
                {chItems.length} total • {chItems.filter((i) => i.status === "Published").length}{" "}
                published
              </p>
            </Card>
          );
        })}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
        {(
          [
            ["pipeline", "Pipeline", Layers],
            ["calendar", "Content Calendar", CalendarDays],
            ["upcoming", `Upcoming (${upcomingItems.length})`, Sparkles],
            ["published", `Published (${publishedItems.length})`, Sparkles],
            ["drafts", `Drafts (${draftItems.length})`, Edit3],
            ["analytics", "Manual Analytics", BarChart3],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => setActiveTab(k)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors",
              activeTab === k
                ? "bg-accent-soft text-rose"
                : "text-text-muted hover:text-text"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* PIPELINE VIEW */}
      {activeTab === "pipeline" ? (
        filteredItems.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No content items yet"
            description="Create a channel and plan your content ideas, scripts, captions, and publication dates."
            action={
              <Button size="sm" onClick={() => openItemModal()}>
                Create Content Item
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {availableStatuses.map((statusName) => {
              const colItems = filteredItems.filter((i) => i.status === statusName);
              return (
                <Card key={statusName} className="flex flex-col p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-serif text-base font-semibold text-text">{statusName}</h3>
                    <Badge variant="muted">{colItems.length}</Badge>
                  </div>
                  <div className="space-y-2.5">
                    {colItems.length === 0 ? (
                      <p className="text-[11px] text-text-subtle">Empty stage</p>
                    ) : (
                      colItems.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => openItemModal(item)}
                          className="cursor-pointer rounded-xl border border-border bg-surface-elevated p-3 hover:border-accent"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant="accent">{item.platform || "Content"}</Badge>
                            {item.planned_date ? (
                              <span className="text-[10px] text-text-subtle">
                                {formatISTDate(item.planned_date, "d MMM")}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-text">{item.title}</p>
                          {item.category ? (
                            <p className="text-[11px] text-text-muted">{item.category}</p>
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : null}

      {/* CONTENT CALENDAR VIEW */}
      {activeTab === "calendar" ? (
        <Card className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-text">
              {formatISTDate(`${calendarMonth}-01`, "MMMM yyyy")} Content Calendar
            </h3>
            <Select
              value={calendarMonth}
              onChange={(e) => setCalendarMonth(e.target.value)}
              className="w-44"
            >
              {months2027.map((m) => (
                <option key={m.yearMonth} value={m.yearMonth}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="text-center text-xs font-semibold text-text-subtle">
                {d}
              </div>
            ))}
            {monthGrid.map((d) => {
              const inM = d.startsWith(calendarMonth);
              const dayItems = filteredItems.filter((i) => i.planned_date === d);
              return (
                <div
                  key={d}
                  onDoubleClick={() => openItemModal(undefined, d)}
                  className={cn(
                    "min-h-[84px] rounded-xl border border-border p-1.5",
                    !inM && "opacity-35 bg-surface-muted/40"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-text">{Number(d.slice(8, 10))}</span>
                    <button
                      type="button"
                      onClick={() => openItemModal(undefined, d)}
                      className="text-text-subtle hover:text-rose"
                      aria-label={`Schedule content on ${d}`}
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="mt-1 space-y-1">
                    {dayItems.map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => openItemModal(it)}
                        className="block w-full truncate rounded bg-accent-soft px-1.5 py-0.5 text-left text-[10px] font-medium text-rose"
                      >
                        {it.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}

      {/* LIST TABS: UPCOMING / PUBLISHED / DRAFTS */}
      {activeTab === "upcoming" || activeTab === "published" || activeTab === "drafts" ? (
        <div className="space-y-3">
          {(activeTab === "upcoming"
            ? upcomingItems
            : activeTab === "published"
            ? publishedItems
            : draftItems
          ).map((item) => (
            <Card key={item.id} className="flex items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base">{item.title}</CardTitle>
                  <Badge variant="accent">{item.status}</Badge>
                  {item.platform ? <Badge variant="muted">{item.platform}</Badge> : null}
                  {item.planned_date ? (
                    <Badge variant="default">
                      {formatISTDate(item.planned_date, "d MMM yyyy")}
                    </Badge>
                  ) : null}
                </div>
                {item.idea ? (
                  <p className="truncate text-xs text-text-muted">{item.idea}</p>
                ) : null}
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" onClick={() => openItemModal(item)}>
                  <Edit3 className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => deleteItem(item.id)}
                  className="text-danger hover:bg-danger/10"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : null}

      {/* MANUAL ANALYTICS TAB */}
      {activeTab === "analytics" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-text-muted">
              Record real performance metrics manually for your channels and posts.
            </p>
            <Button
              size="sm"
              onClick={() => {
                setAnChannelId(activeChannel?.id || channels[0]?.id || "");
                setAnalyticsModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Log Manual Metrics
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Card>
              <p className="text-xs text-text-muted">Total Views</p>
              <p className="mt-1 font-serif text-2xl font-semibold text-rose">
                {filteredAnalytics.reduce((s, a) => s + a.views, 0).toLocaleString()}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-text-muted">Total Likes</p>
              <p className="mt-1 font-serif text-2xl font-semibold text-text">
                {filteredAnalytics.reduce((s, a) => s + a.likes, 0).toLocaleString()}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-text-muted">Comments</p>
              <p className="mt-1 font-serif text-2xl font-semibold text-text">
                {filteredAnalytics.reduce((s, a) => s + a.comments, 0).toLocaleString()}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-text-muted">Followers Gained</p>
              <p className="mt-1 font-serif text-2xl font-semibold text-success">
                +{filteredAnalytics.reduce((s, a) => s + a.followers_gained, 0).toLocaleString()}
              </p>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Manually Recorded Performance</CardTitle>
                <CardDescription>Views &amp; engagement over time</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {analyticsChartData.length === 0 ? (
                <p className="text-xs text-text-muted">
                  No analytics logged yet. Click &ldquo;Log Manual Metrics&rdquo; to enter real
                  numbers from your platforms.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                      <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                      <Tooltip />
                      <Bar dataKey="views" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="likes" fill="var(--rose)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Channel Modal */}
      <Modal
        open={channelModalOpen}
        onClose={() => setChannelModalOpen(false)}
        title={editingChannel ? "Edit Content Channel" : "New Content Channel"}
      >
        <form onSubmit={handleSaveChannel} className="space-y-4">
          <div>
            <Label htmlFor="ch-name">Channel Name</Label>
            <Input
              id="ch-name"
              value={chName}
              onChange={(e) => setChName(e.target.value)}
              placeholder="Mahi Research Lab / Instagram Studio"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ch-plat">Platform</Label>
              <Input
                id="ch-plat"
                value={chPlatform}
                onChange={(e) => setChPlatform(e.target.value)}
                placeholder="YouTube, Instagram, Substack..."
              />
            </div>
            <div>
              <Label htmlFor="ch-handle">Handle</Label>
              <Input
                id="ch-handle"
                value={chHandle}
                onChange={(e) => setChHandle(e.target.value)}
                placeholder="@mahi"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="ch-statuses">Configurable Pipeline Statuses (comma-separated)</Label>
            <Input
              id="ch-statuses"
              value={chStatuses}
              onChange={(e) => setChStatuses(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="ch-desc">Description</Label>
            <Textarea
              id="ch-desc"
              value={chDesc}
              onChange={(e) => setChDesc(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setChannelModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Channel</Button>
          </div>
        </form>
      </Modal>

      {/* Content Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? "Edit Content Item" : "New Content Item"}
        maxWidth="lg"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div>
            <Label htmlFor="ci-title">Content Title</Label>
            <Input
              id="ci-title"
              value={itTitle}
              onChange={(e) => setItTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="ci-ch">Channel</Label>
              <Select
                id="ci-ch"
                value={itChannelId}
                onChange={(e) => {
                  const id = e.target.value;
                  setItChannelId(id);
                  const found = channels.find((c) => c.id === id);
                  if (found) setItPlatform(found.platform);
                }}
              >
                <option value="">Unassigned</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="ci-plat">Platform</Label>
              <Input
                id="ci-plat"
                value={itPlatform}
                onChange={(e) => setItPlatform(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ci-cat">Category</Label>
              <Input
                id="ci-cat"
                value={itCategory}
                onChange={(e) => setItCategory(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ci-status">Status</Label>
              <Select
                id="ci-status"
                value={itStatus}
                onChange={(e) => setItStatus(e.target.value)}
              >
                {availableStatuses.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="ci-date">Planned Publication Date (IST)</Label>
            <Input
              id="ci-date"
              type="date"
              value={itDate}
              onChange={(e) => setItDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="ci-idea">Content Idea</Label>
            <Textarea
              id="ci-idea"
              value={itIdea}
              onChange={(e) => setItIdea(e.target.value)}
              rows={2}
            />
          </div>
          <div>
            <Label htmlFor="ci-script">Script</Label>
            <Textarea
              id="ci-script"
              value={itScript}
              onChange={(e) => setItScript(e.target.value)}
              rows={4}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ci-caption">Caption</Label>
              <Textarea
                id="ci-caption"
                value={itCaption}
                onChange={(e) => setItCaption(e.target.value)}
                rows={2}
              />
            </div>
            <div>
              <Label htmlFor="ci-tags">Hashtags</Label>
              <Textarea
                id="ci-tags"
                value={itHashtags}
                onChange={(e) => setItHashtags(e.target.value)}
                rows={2}
                placeholder="#phdlife #2027"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="ci-notes">Notes</Label>
            <Textarea
              id="ci-notes"
              value={itNotes}
              onChange={(e) => setItNotes(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Content Item</Button>
          </div>
        </form>
      </Modal>

      {/* Manual Analytics Modal */}
      <Modal
        open={analyticsModalOpen}
        onClose={() => setAnalyticsModalOpen(false)}
        title="Log Manual Content Analytics"
      >
        <form onSubmit={handleSaveAnalytics} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="an-ch">Channel</Label>
              <Select
                id="an-ch"
                value={anChannelId}
                onChange={(e) => setAnChannelId(e.target.value)}
              >
                <option value="">All / General</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="an-date">Date (IST)</Label>
              <Input
                id="an-date"
                type="date"
                value={anDate}
                onChange={(e) => setAnDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div>
            <Label htmlFor="an-item">Content Item (optional)</Label>
            <Select
              id="an-item"
              value={anItemId}
              onChange={(e) => setAnItemId(e.target.value)}
            >
              <option value="">Channel-level snapshot</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.title}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="an-views">Views</Label>
              <Input
                id="an-views"
                type="number"
                min={0}
                value={anViews}
                onChange={(e) => setAnViews(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <Label htmlFor="an-likes">Likes</Label>
              <Input
                id="an-likes"
                type="number"
                min={0}
                value={anLikes}
                onChange={(e) => setAnLikes(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <Label htmlFor="an-comm">Comments</Label>
              <Input
                id="an-comm"
                type="number"
                min={0}
                value={anComments}
                onChange={(e) => setAnComments(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <Label htmlFor="an-sh">Shares</Label>
              <Input
                id="an-sh"
                type="number"
                min={0}
                value={anShares}
                onChange={(e) => setAnShares(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <Label htmlFor="an-fol">Followers Gained</Label>
              <Input
                id="an-fol"
                type="number"
                value={anFollowers}
                onChange={(e) => setAnFollowers(Number(e.target.value) || 0)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="an-notes">Notes</Label>
            <Textarea
              id="an-notes"
              value={anNotes}
              onChange={(e) => setAnNotes(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAnalyticsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Metrics</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
