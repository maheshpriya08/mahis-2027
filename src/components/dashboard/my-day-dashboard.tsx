"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, Check, ChevronRight, Circle, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatISTDate, getGreetingIST, getTodayIST } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { QuickAddModal } from "@/components/planner/quick-add-modal";
import type { CalendarEvent, Countdown, DashboardWidget, Goal, Habit, HabitLog, MonthlyReview, Profile, Quote, Task } from "@/types/database";

type JournalLine = { id: string; entry_date: string; title: string; content: string; created_at: string };
const QUOTES = [
  "Every difficult equation is another step towards understanding.",
  "Your research journey is built one curious question at a time.",
  "You don't need all the answers to begin discovering.",
  "Small discoveries today can become meaningful contributions tomorrow.",
  "Be patient with the process; brilliant work takes time.",
  "A little progress every day creates a remarkable year.",
  "Show up, even when motivation forgets to visit.",
  "Consistency is a promise you keep to yourself.",
  "Your ordinary days are building your extraordinary future.",
  "You don't have to be perfect. Just keep moving.",
  "Build a life that makes your younger self smile.",
  "Your dreams deserve more than just a place in your notebook.",
  "Be brave enough to become the woman you imagine.",
  "Don't shrink your dreams to fit today's circumstances.",
  "One focused year can change the direction of your story.",
  "Create before you feel completely ready.",
  "Your ideas become valuable when you give them life.",
  "A calm, consistent effort is stronger than a perfect plan.",
  "Make room for the person you are becoming.",
  "Your next chapter begins with the choice you make today.",
  "Progress is proof that you kept showing up.",
  "Let curiosity lead, and let patience keep you going.",
  "A small promise kept today builds trust in yourself.",
  "You are allowed to grow at your own pace.",
  "The work you do quietly still counts.",
  "One page, one idea, one task: begin there.",
  "Your future is shaped by the habits you repeat.",
  "Celebrate the effort, not only the outcome.",
  "You can start again without starting from zero.",
  "Make today a day your future self will thank you for."
];


function RollingNumber({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(value);
  const previous = useRef(value);
  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const started = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / 420);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(from + (value - from) * eased));
      if (t < 1) frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [value]);
  return <span className="tabular-nums">{shown}{suffix}</span>;
}

const panelColors = ["pastel-panel-pink", "pastel-panel-lavender", "pastel-panel-mint", "pastel-panel-peach", "pastel-panel-butter"];
const dayIndex = (date: string) => Math.max(0, Math.min(364, Math.floor((new Date(date + "T12:00:00+05:30").getTime() - new Date("2027-01-01T12:00:00+05:30").getTime()) / 86400000)));
const dateKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const completedDate = (timestamp: string) => dateKey(new Date(timestamp));

export function MyDayDashboard({ profile, initialTasks, initialHabits, initialHabitLogs, initialGoals }: {
  profile: Profile; initialWidgets: DashboardWidget[]; initialQuotes: Quote[]; initialTasks: Task[]; initialEvents: CalendarEvent[]; initialHabits: Habit[]; initialHabitLogs: HabitLog[]; initialGoals: Goal[]; initialCountdowns: Countdown[]; initialReview: MonthlyReview | null;
}) {
  const { notify } = useToast();
  const today = getTodayIST();
  const [tasks, setTasks] = useState(initialTasks);
  const [habits, setHabits] = useState(initialHabits);
  const [habitLogs, setHabitLogs] = useState(initialHabitLogs);
  const [goals] = useState(initialGoals);
  const [journal, setJournal] = useState<JournalLine[]>([]);
  const [proudLine, setProudLine] = useState("");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [winOpen, setWinOpen] = useState(false);
  const [winText, setWinText] = useState("");
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [quoteReady, setQuoteReady] = useState(false);
  const taskRowRefs = useRef(new Map<string, HTMLDivElement>());
  const previousTaskRects = useRef(new Map<string, DOMRect>());

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const refresh = async () => {
      const [taskRes, habitRes, logRes] = await Promise.all([
        supabase.from("tasks").select("*").eq("user_id", profile.user_id).order("created_at", { ascending: false }),
        supabase.from("habits").select("*").eq("user_id", profile.user_id).eq("is_archived", false).order("created_at", { ascending: true }),
        supabase.from("habit_logs").select("*").eq("user_id", profile.user_id),
      ]);
      if (taskRes.data) setTasks(taskRes.data as Task[]);
      if (habitRes.data) setHabits(habitRes.data as Habit[]);
      if (logRes.data) setHabitLogs(logRes.data as HabitLog[]);
    };
    const channel = supabase.channel("mahi-home-live-data")
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks", filter: `user_id=eq.${profile.user_id}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "habits", filter: `user_id=eq.${profile.user_id}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "habit_logs", filter: `user_id=eq.${profile.user_id}` }, refresh)
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [profile.user_id]);

  useEffect(() => {
    let previous = -1;
    try { previous = Number(window.localStorage.getItem("mahi-2027-last-quote") ?? -1); } catch {}
    let next = previous;
    while (next === previous || next < 0 || next >= QUOTES.length) next = Math.floor(Math.random() * QUOTES.length);
    setQuoteIndex(next);
    try { window.localStorage.setItem("mahi-2027-last-quote", String(next)); } catch {}
    setQuoteReady(true);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const loadJournal = async () => {
      const { data } = await supabase.from("journal_entries").select("id,entry_date,title,content,created_at").eq("user_id", profile.user_id).order("entry_date", { ascending: false });
      if (data) setJournal(data as JournalLine[]);
    };
    void loadJournal();
    const channel = supabase.channel("mahi-home-journal").on("postgres_changes", { event: "*", schema: "public", table: "journal_entries", filter: `user_id=eq.${profile.user_id}` }, loadJournal).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [profile.user_id]);

  const todayTasks = tasks.filter(t => t.scheduled_date === today || t.due_date === today);
  const sortedTasks = useMemo(() => [...todayTasks].sort((a,b) => {
    const rank = (p: Task["priority"]) => p === "top" ? 0 : p === "high" ? 0 : p === "normal" ? 1 : 2;
    return rank(a.priority) - rank(b.priority) || Number(a.status === "completed") - Number(b.status === "completed") || (a.created_at ?? "").localeCompare(b.created_at ?? "");
  }), [todayTasks]);
  const openTasks = todayTasks.filter(t => t.status !== "completed");
  const doneTasks = tasks.filter(t => t.status === "completed" && ((t.completed_at ? completedDate(t.completed_at).startsWith("2027-") : false) || t.scheduled_date?.startsWith("2027-") || t.due_date?.startsWith("2027-")));
  const todayLogs = habitLogs.filter(l => l.log_date === today && l.completed);
  const journalDays = new Set(journal.filter(j => j.entry_date.startsWith("2027-")).map(j => j.entry_date));
  const proudEntries = journal.filter(j => j.entry_date.startsWith("2027-") && (j.title === "One Proud Line" || j.title.startsWith("Proud win")));
  const dayOfYear = today.startsWith("2027-") ? dayIndex(today) + 1 : today < "2027-01-01" ? 1 : 365;
  const usedWell = new Set<string>();
  tasks.filter(t => t.status === "completed" && t.completed_at).forEach(t => usedWell.add(completedDate(t.completed_at!)));
  habitLogs.filter(l => l.completed).forEach(l => usedWell.add(l.log_date));
  journal.forEach(j => usedWell.add(j.entry_date));
  const yearPct = Math.round(dayOfYear / 365 * 100);
  const todayDoneTasks = todayTasks.filter(t => t.status === "completed").length;
  const proudCount = proudEntries.length + doneTasks.length;
  const weekStart = new Date(new Date(today + "T12:00:00+05:30").getTime() - 6 * 86400000);
  const weekStartKey = dateKey(weekStart);
  const weeklyTasks = tasks.filter(t => t.status === "completed" && t.completed_at && completedDate(t.completed_at) >= weekStartKey).length;
  const weeklyHabits = habitLogs.filter(l => l.completed && l.log_date >= weekStartKey && l.log_date <= today).length;
  const weeklyJournal = journal.filter(j => j.entry_date >= weekStartKey && j.entry_date <= today).length;

  const areaScore = (match: (t: Task) => boolean, goalMatch: (g: Goal) => boolean) => {
    const rows = tasks.filter(match);
    const taskRate = rows.length ? rows.filter(t => t.status === "completed").length / rows.length * 100 : null;
    const matchingGoals = goals.filter(goalMatch);
    const goalRate = matchingGoals.length ? matchingGoals.reduce((sum, g) => sum + g.progress, 0) / matchingGoals.length : null;
    if (taskRate === null && goalRate === null) return 0;
    if (taskRate === null) return Math.round(goalRate ?? 0);
    if (goalRate === null) return Math.round(taskRate);
    return Math.round((taskRate + goalRate) / 2);
  };
  const areas = [
    { name: "PhD & Research", emoji: "🔬", score: areaScore(t => t.context === "phd" || /research|phd/i.test(t.category), g => /research|phd/i.test(g.category)) },
    { name: "Learning", emoji: "📚", score: areaScore(t => t.context === "study" || /study|learn/i.test(t.category), g => /study|learn/i.test(g.category)) },
    { name: "Content Creation", emoji: "🎬", score: areaScore(t => /content|creator/i.test(t.category) || /content/i.test(t.title), g => /content|creator/i.test(g.category)) },
    { name: "Financial Growth", emoji: "💰", score: areaScore(t => /finance|money/i.test(t.category) || /finance/i.test(t.context), g => /finance|money/i.test(g.category)) },
    { name: "Health & Routines", emoji: "🌱", score: habits.length ? Math.round(todayLogs.length / habits.length * 100) : 0 },
    { name: "Personal Growth", emoji: "💗", score: areaScore(t => t.context === "personal", g => /personal|growth/i.test(g.category)) },
  ];
  const lifeScore = Math.round(areas.reduce((sum, a) => sum + a.score, 0) / areas.length);
  const dayActivity = useMemo(() => {
    const map = new Map<string, number>();
    tasks.forEach(t => { if (t.status === "completed" && t.completed_at) { const d=completedDate(t.completed_at); map.set(d,(map.get(d)||0)+1); } });
    habitLogs.forEach(l => { if (l.completed) map.set(l.log_date,(map.get(l.log_date)||0)+1); });
    journal.forEach(j => map.set(j.entry_date,(map.get(j.entry_date)||0)+1));
    return map;
  }, [tasks, habitLogs, journal]);
  const achievements = [
    { title: "First step", detail: "Complete your first task", unlocked: doneTasks.length >= 1, emoji: "🌱" },
    { title: "Five wins", detail: "Complete five tasks", unlocked: doneTasks.length >= 5, emoji: "⭐" },
    { title: "Habit keeper", detail: "Log five habits", unlocked: habitLogs.filter(l=>l.completed).length >= 5, emoji: "🔥" },
    { title: "Words matter", detail: "Write your first journal entry", unlocked: journal.length >= 1, emoji: "📓" },
    { title: "Proud voice", detail: "Save your first proud line", unlocked: proudEntries.length >= 1, emoji: "💗" },
    { title: "Ten proud moments", detail: "Collect ten proud moments", unlocked: proudCount >= 10, emoji: "🏆" },
  ];
  const unlocked = achievements.filter(a=>a.unlocked).length;
  const [celebrate, setCelebrate] = useState(false);
  const previousUnlocked = useRef(unlocked);
  useEffect(() => {
    if (unlocked > previousUnlocked.current) {
      setCelebrate(true);
      const timer = window.setTimeout(() => setCelebrate(false), 1500);
      previousUnlocked.current = unlocked;
      return () => window.clearTimeout(timer);
    }
    previousUnlocked.current = unlocked;
  }, [unlocked]);

  const changePriority = async (task: Task) => {
    previousTaskRects.current.clear();
    taskRowRefs.current.forEach((node, id) => previousTaskRects.current.set(id, node.getBoundingClientRect()));
    const cycle: Task["priority"][] = ["top", "high", "normal", "low"];
    const next = cycle[(cycle.indexOf(task.priority) + 1) % cycle.length];
    const previous = tasks;
    setTasks(current => current.map(t => t.id === task.id ? { ...t, priority: next, is_priority: next === "top" || next === "high" } : t));
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("tasks").update({ priority: next, is_priority: next === "top" || next === "high" }).eq("id", task.id);
    if (error) { setTasks(previous); notify({ title: "Priority could not be saved", description: error.message, type: "error" }); }
  };
  const toggleTask = async (task: Task) => {
    const next = task.status === "completed" ? "todo" : "completed";
    const previous = tasks;
    setTasks(current => current.map(t => t.id === task.id ? { ...t, status: next, completed_at: next === "completed" ? new Date().toISOString() : null } : t));
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("tasks").update({ status: next, completed_at: next === "completed" ? new Date().toISOString() : null }).eq("id", task.id);
    if (error) { setTasks(previous); notify({ title: "Task update failed", description: error.message, type: "error" }); }
  };
  const saveProudLine = async () => {
    const content = proudLine.trim();
    if (!content) return;
    const supabase = createClient();
    if (!supabase) return;
    const optimistic: JournalLine = { id: `local-${Date.now()}`, entry_date: today, title: "One Proud Line", content, created_at: new Date().toISOString() };
    setJournal(current => [optimistic, ...current]);
    setProudLine("");
    const { data, error } = await supabase.from("journal_entries").insert({ user_id: profile.user_id, entry_date: today, title: "One Proud Line", content }).select("id,entry_date,title,content,created_at").single();
    if (error) { setJournal(current=>current.filter(j=>j.id!==optimistic.id)); setProudLine(content); notify({title:"Could not save your proud line",description:error.message,type:"error"}); return; }
    if (data) setJournal(current=>[data as JournalLine,...current.filter(j=>j.id!==optimistic.id)]);
    notify({ title: "A proud moment saved to your wall ✨", type: "success" });
  };
  const addWin = async () => {
    const content = winText.trim();
    if (!content) return;
    const supabase = createClient();
    if (!supabase) return;
    const optimistic: JournalLine = { id: `local-${Date.now()}`, entry_date: today, title: "Proud win", content, created_at: new Date().toISOString() };
    setJournal(current=>[optimistic,...current]); setWinText(""); setWinOpen(false);
    const { data, error } = await supabase.from("journal_entries").insert({ user_id: profile.user_id, entry_date: today, title: "Proud win", content }).select("id,entry_date,title,content,created_at").single();
    if (error) { setJournal(current=>current.filter(j=>j.id!==optimistic.id)); setWinText(content); setWinOpen(true); notify({title:"Could not save this win",description:error.message,type:"error"}); return; }
    if (data) setJournal(current=>[data as JournalLine,...current.filter(j=>j.id!==optimistic.id)]);
    notify({title:"Your win is on the wall ⭐",type:"success"});
  };
  const nextQuote = () => setQuoteIndex(i => { let next=i; while(next===i) next=Math.floor(Math.random()*QUOTES.length); try { window.localStorage.setItem("mahi-2027-last-quote",String(next)); } catch {} return next; });
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      previousTaskRects.current.clear();
      return;
    }
    taskRowRefs.current.forEach((node, id) => {
      const before = previousTaskRects.current.get(id);
      if (!before) return;
      const after = node.getBoundingClientRect();
      const dx = before.left - after.left;
      const dy = before.top - after.top;
      if (dx || dy) node.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
        { duration: 320, easing: "cubic-bezier(.22,1,.36,1)" }
      );
    });
    previousTaskRects.current.clear();
  }, [sortedTasks]);


  const card = (title: string, emoji: string, children: React.ReactNode, color = "pastel-panel-pink", action?: React.ReactNode) => (
    <section className={cn("pastel-card p-5 sm:p-6", color)}>
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-heading text-xl font-extrabold">{emoji} {title}</h2>{action}</div>{children}
    </section>
  );

  return (
    <div className="relative mx-auto max-w-5xl space-y-5 pb-8">
      {celebrate && <div aria-live="polite" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">{["💗","✨","🌸","⭐","💜","🦋","🎉","🌷","🏆","💚","🌟","🎀"].map((item,i)=><span key={i} className="badge-confetti" style={{left:`${8+i*7.5}%`,animationDelay:`${i*35}ms`}}>{item}</span>)}</div>}
      <header className="px-1 pt-2">
        <p className="text-sm font-bold text-rose">{formatISTDate(today, "EEEE, d MMMM yyyy")} · Day {dayOfYear} of 365</p>
        <h1 className="mt-2 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">{getGreetingIST()}, <span className="text-rose">{profile.name}</span> 🌸</h1>
        <p className="mt-2 text-sm text-text-muted">A gentle plan for a meaningful day.</p>
      </header>

      {card("Why be proud today", "💬", <><p className="font-heading text-2xl font-bold leading-snug">“{quoteReady ? QUOTES[quoteIndex] : QUOTES[0]}”</p><div className="mt-4 flex items-center justify-between"><span className="pastel-sticker">For you, Mahi</span><button onClick={nextQuote} className="rounded-full bg-white/80 px-4 py-2 text-sm font-bold text-rose shadow-sm">↻ New quote</button></div></>, "pastel-panel-lavender")}

      {card("Your 2027 so far", "🌷", <><div className="flex items-end justify-between gap-3"><div><p className="font-heading text-3xl font-extrabold">Day {dayOfYear} of 365</p><p className="text-sm text-text-muted">{yearPct}% of the year</p></div><div className="relative grid h-20 w-20 place-items-center rounded-full" style={{background:`conic-gradient(var(--accent) ${yearPct}%, #f4e5eb 0)`}}><div className="grid h-14 w-14 place-items-center rounded-full bg-white text-sm font-extrabold">{yearPct}%</div></div></div><div className="mt-4 h-3 overflow-hidden rounded-full bg-white/80"><div className="h-full rounded-full bg-rose transition-[width] duration-700" style={{width:`${yearPct}%`}}/></div><div className="mt-3 flex justify-between text-xs font-bold text-text-muted"><span>{365-dayOfYear} days still to come</span><span>{usedWell.size} days used well ⭐</span></div></>, "pastel-panel-butter")}

      {card("What you have accomplished", "🏆", <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[{n:doneTasks.length,l:"Tasks done",e:"✅"},{n:proudCount,l:"Wins",e:"🏆"},{n:journalDays.size,l:"Journal days",e:"📓"},{n:todayLogs.length,l:"Habits kept today",e:"🌱"},{n:0,l:"Pages read",e:"📖"},{n:lifeScore,l:"Life score",e:"🌈",pct:true}].map((x,i)=><div key={x.l} className={cn("rounded-2xl bg-white/80 p-4",panelColors[i%panelColors.length])}><p className="font-heading text-3xl font-extrabold"><RollingNumber value={x.n} suffix={x.pct?"%":""}/></p><p className="mt-1 text-xs font-bold text-text-muted">{x.e} {x.l}</p></div>)}</div>, "pastel-panel-mint")}

      {card("What should I do today?", "🌈", <><div className="mb-3 flex items-center justify-between text-sm font-bold"><span><RollingNumber value={todayDoneTasks}/> done · <RollingNumber value={openTasks.length}/> left</span><span>{todayTasks.length ? Math.round(todayDoneTasks/todayTasks.length*100) : 0}%</span></div><div className="mb-4 h-3 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-mint transition-[width] duration-500" style={{width:`${todayTasks.length?todayDoneTasks/todayTasks.length*100:0}%`}}/></div><div className="mb-3 flex items-center justify-between gap-2"><p className="text-xs font-semibold text-text-muted">Ordered by priority — P1 first. Tap a badge to change it.</p><button onClick={()=>setQuickAddOpen(true)} className="rounded-full bg-rose px-3 py-2 text-xs font-extrabold text-white">+ Add</button></div>{sortedTasks.map(task=><div key={task.id} ref={node => { if (node) taskRowRefs.current.set(task.id, node); else taskRowRefs.current.delete(task.id); }} className="priority-row mb-2 flex items-center gap-3 rounded-2xl bg-white/90 p-3"><button aria-label={task.status==="completed"?"Mark task incomplete":"Complete task"} onClick={()=>void toggleTask(task)} className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full border-2",task.status==="completed"?"border-mint bg-mint text-white":"border-pink-soft text-transparent")}>{task.status==="completed"?<Check className="h-4 w-4"/>:<Circle className="h-4 w-4"/>}</button><div className="min-w-0 flex-1"><p className={cn("truncate text-sm font-bold",task.status==="completed"&&"text-text-muted line-through")}>{task.title}</p><p className="text-[11px] text-text-muted">{task.category || task.context}</p></div><button onClick={()=>void changePriority(task)} className={cn("rounded-full px-3 py-1 text-[10px] font-extrabold",task.priority==="top"||task.priority==="high"?"bg-pink-soft text-rose":task.priority==="normal"?"bg-lavender text-text":"bg-cream text-text-muted")}>{task.priority==="top"?"P1 Must":task.priority==="high"?"P1 High":task.priority==="normal"?"P2":"P3 Later"}</button></div>)}{todayTasks.length===0&&<p className="rounded-2xl bg-white/70 p-5 text-center text-sm text-text-muted">Today&apos;s plan is ready 🌈 Add your first task to begin.</p>}</>, "pastel-panel-pink")}

      {card("Habits", "🌱", <div className="flex flex-wrap items-center gap-2"><span className="font-heading text-3xl font-extrabold">{todayLogs.length} / {habits.length}</span><span className="text-sm font-bold text-text-muted">done today</span><Link href="/habits" className="ml-auto rounded-full bg-white px-4 py-2 text-xs font-extrabold text-rose">Open tracker →</Link></div>, "pastel-panel-mint")}

      {card("One proud line", "⭐", <><p className="mb-2 text-sm text-text-muted">Today I am proud because…</p><div className="flex flex-col gap-2 sm:flex-row"><input value={proudLine} onChange={e=>setProudLine(e.target.value)} placeholder="Write one thing you are proud of today…" className="min-w-0 flex-1 rounded-2xl border border-pink-soft bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-pink-soft"/><button onClick={()=>void saveProudLine()} disabled={!proudLine.trim()} className="rounded-2xl bg-rose px-5 py-3 text-sm font-extrabold text-white disabled:opacity-40">Save ⭐</button></div><p className="mt-2 text-xs text-text-muted">Saved to your existing journal and shown on your Proud Wall.</p></>, "pastel-panel-peach")}

      {card("Weekly proud recap", "🌿", <div className="grid grid-cols-3 gap-2 text-center">{[{n:weeklyTasks,l:"Tasks finished"},{n:weeklyHabits,l:"Habits kept"},{n:weeklyJournal,l:"Journal days"}].map(x=><div key={x.l} className="rounded-2xl bg-white/80 p-3"><p className="font-heading text-2xl font-extrabold">{x.n}</p><p className="text-[10px] font-bold text-text-muted">{x.l}</p></div>)}</div>, "pastel-panel-lavender")}

      <div className="grid gap-5 md:grid-cols-2">
        {card("Proud Wall", "🏆", <><p className="text-sm text-text-muted">Every win lives here. Your effort deserves to be seen.</p><p className="my-3 font-heading text-4xl font-extrabold">{proudCount} <span className="text-sm text-text-muted">wins in 2027</span></p><button onClick={()=>setWinOpen(v=>!v)} className="rounded-full bg-rose px-4 py-2 text-xs font-extrabold text-white">+ Add a win</button>{winOpen&&<div className="mt-3 flex gap-2"><input value={winText} onChange={e=>setWinText(e.target.value)} placeholder="A moment worth remembering" className="min-w-0 flex-1 rounded-xl border bg-white px-3 py-2 text-sm"/><button onClick={()=>void addWin()} className="rounded-xl bg-mint px-3 text-xs font-bold">Save</button></div>}<div className="mt-4 space-y-2">{[...proudEntries,...doneTasks.slice(0,8).map(t=>({id:t.id,entry_date:t.completed_at?.slice(0,10)||today,title:"Task completed",content:t.title,created_at:t.created_at}))].slice(0,8).map(w=><div key={w.id} className="rounded-xl bg-white/80 p-3"><p className="text-sm font-bold">⭐ {w.content}</p><p className="mt-1 text-[10px] text-text-muted">{formatISTDate(w.entry_date,"d MMM yyyy")}</p></div>)}</div></>, "pastel-panel-peach")}
        {card("Achievement badges", "✨", <><p className="mb-3 text-sm text-text-muted">{unlocked} of {achievements.length} unlocked</p><div className="grid grid-cols-2 gap-2">{achievements.map(a=><div key={a.title} className={cn("rounded-xl p-3",a.unlocked?"bg-white shadow-sm":"bg-white/45 opacity-50")}><p className="text-xl">{a.emoji}</p><p className="text-xs font-extrabold">{a.title}</p><p className="text-[10px] text-text-muted">{a.detail}</p></div>)}</div></>, "pastel-panel-butter")}
      </div>

      {card("2027 life scorecard", "🌈", <><p className="mb-4 text-sm text-text-muted">Six areas, one gentle number. It grows as you do.</p><div className="mb-4 flex items-center gap-4"><div className="grid h-20 w-20 place-items-center rounded-full bg-white text-2xl font-extrabold text-rose shadow-sm">{lifeScore}%</div><div className="flex-1"><div className="h-3 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-rose transition-[width] duration-700" style={{width:`${lifeScore}%`}}/></div><p className="mt-2 text-xs text-text-muted">Calculated from your existing task and habit records.</p></div></div><div className="grid gap-3 sm:grid-cols-2">{areas.map(a=><div key={a.name} className="rounded-xl bg-white/80 p-3"><div className="mb-2 flex justify-between text-xs font-bold"><span>{a.emoji} {a.name}</span><span>{a.score}%</span></div><div className="h-2 overflow-hidden rounded-full bg-pink-pale"><div className="h-full rounded-full bg-lav transition-[width] duration-700" style={{width:`${a.score}%`}}/></div></div>)}</div></>, "pastel-panel-lavender")}

      {card("365-day memory calendar", "🗓️", <><p className="mb-3 text-sm font-bold">Day {dayOfYear} of 365 · {yearPct}% of the year</p><div className="grid grid-cols-13 gap-1 sm:grid-cols-20">{Array.from({length:365},(_,i)=>{const d=new Date(Date.UTC(2027,0,1+i));const key=`2027-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}`;const count=dayActivity.get(key)||0;const active=key===today;return <span key={i} title={`${key}: ${count} activities`} className={cn("aspect-square rounded-[5px]",count===0?"bg-cream":count===1?"bg-pink-soft":count===2?"bg-lavender":"bg-mint",active&&"ring-2 ring-rose ring-offset-1")}/>})}</div><div className="mt-3 flex flex-wrap gap-3 text-[10px] font-bold text-text-muted"><span>🟨 Quiet day</span><span>🌸 Activity</span><span>💜 Multiple</span><span>🌿 More wins</span></div><p className="mt-2 text-xs text-text-muted">Quiet days never erase the coloured ones.</p></>, "pastel-panel-pink")}

      {card("Monthly trophy shelf", "🏆", <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{Array.from({length:12},(_,i)=>{const count=proudEntries.filter(w=>w.entry_date.startsWith(`2027-${String(i+1).padStart(2,"0")}`)).length;return <div key={i} className="rounded-2xl bg-white/80 p-3 text-center"><p className="text-xl">{count?"🏆":"🌟"}</p><p className="mt-1 text-[10px] font-extrabold">{new Date(2027,i,1).toLocaleString("en",{month:"short"})}</p><p className="text-[10px] text-text-muted">{count} wins</p></div>})}</div>, "pastel-panel-butter")}

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/journal" className="pastel-card pastel-panel-peach flex items-center gap-3 p-5"><BookOpen className="h-7 w-7 text-rose"/><div><p className="font-heading font-extrabold">Write today&apos;s diary</p><p className="text-xs text-text-muted">Two honest minutes are enough.</p></div><ChevronRight className="ml-auto h-4 w-4"/></Link>
        <Link href="/vision-board" className="pastel-card pastel-panel-lavender flex items-center gap-3 p-5"><Star className="h-7 w-7 text-rose"/><div><p className="font-heading font-extrabold">My Manifestations 2027</p><p className="text-xs text-text-muted">Keep your vision close.</p></div><ChevronRight className="ml-auto h-4 w-4"/></Link>
      </div>
      <QuickAddModal open={quickAddOpen} onClose={()=>setQuickAddOpen(false)} userId={profile.user_id}/>
    </div>
  );
}
