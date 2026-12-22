 "use client";

/* eslint-disable react-hooks/set-state-in-effect, @typescript-eslint/no-explicit-any, react/no-unescaped-entities */

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowDownToLine, ArrowRight, BarChart3, CalendarDays,
  Check, CheckCircle2, ChevronLeft, ChevronRight, Circle,
  Clock3, Flame, Focus, LayoutDashboard, MoreHorizontal, Pencil,
  Play, Plus, RotateCcw, Search, Settings2, Sparkles, Target,
  Trash2, Upload, X, Zap, Pause, Monitor, BookOpen, Dumbbell,
  Heart, Wallet, Brain, Coffee, Leaf
} from "lucide-react";

type Theme = "dark" | "light" | "adaptive";
type Section = "Overview" | "My Habits" | "Analytics" | "Calendar" | "Focus Studio" | "Settings";
type Habit = {
  id: string;
  name: string;
  category: string;
  color: string;
  icon: string;
  description: string;
  schedule: number[];
  createdAt: string;
  completionDates: string[];
  archived: boolean;
};
type FocusSession = {
  id: string;
  startedAt: string;
  completedAt: string;
  durationMinutes: number;
  label: string;
};

const STORAGE_KEY = "habitflow-premium-v3";
const CATEGORIES = ["Health", "Fitness", "Learning", "Productivity", "Mindfulness", "Finance", "Lifestyle", "Personal Growth"];
const COLORS = ["#8B7CFF", "#53A7FF", "#28C7B7", "#55C58B", "#F4A65B", "#E879A8", "#E2C45B"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const NAV: { name: Section; icon: typeof LayoutDashboard }[] = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "My Habits", icon: CheckCircle2 },
  { name: "Analytics", icon: BarChart3 },
  { name: "Calendar", icon: CalendarDays },
  { name: "Focus Studio", icon: Focus },
];

const dateKey = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
const parseKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const mondayIndex = (d: Date) => (d.getDay() + 6) % 7;
const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000);
const formatDate = (d: Date, options?: Intl.DateTimeFormatOptions) =>
  d.toLocaleDateString(undefined, options ?? { weekday: "long", month: "long", day: "numeric", year: "numeric" });

function streakFor(habit: Habit, today: Date) {
  const set = new Set(habit.completionDates);
  const cursor = startOfDay(today);
  if (!set.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (set.has(dateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
function bestStreakFor(habit: Habit) {
  const dates = [...new Set(habit.completionDates)].sort();
  let best = 0, run = 0, previous: Date | null = null;
  for (const key of dates) {
    const current = parseKey(key);
    if (previous && daysBetween(previous, current) === 1) run++;
    else run = 1;
    best = Math.max(best, run);
    previous = current;
  }
  return best;
}
function scheduled(habit: Habit, date: Date) {
  return habit.schedule.includes(mondayIndex(date));
}
function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

// Best-effort haptics for browsers that expose the Vibration API (currently
// supported on many Android browsers; iOS Safari/PWA does not expose it).
function triggerHaptic(pattern: number | number[] = 16) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Haptics are an enhancement and must never interrupt habit tracking.
  }
}
function defaultHabits(): Habit[] {
  const today = dateKey(new Date());
  return [
    { id: "starter-1", name: "Morning workout", category: "Fitness", color: COLORS[0], icon: "dumbbell", description: "Move your body and build energy.", schedule: [0,1,2,3,4,5,6], createdAt: today, completionDates: [], archived: false },
    { id: "starter-2", name: "Read 20 pages", category: "Learning", color: COLORS[1], icon: "book", description: "Make time for focused learning.", schedule: [0,1,2,3,4,5,6], createdAt: today, completionDates: [], archived: false },
    { id: "starter-3", name: "Deep work session", category: "Productivity", color: COLORS[2], icon: "target", description: "Protect time for meaningful work.", schedule: [0,1,2,3,4], createdAt: today, completionDates: [], archived: false },
    { id: "starter-4", name: "Drink 2L water", category: "Health", color: COLORS[3], icon: "heart", description: "Stay hydrated throughout the day.", schedule: [0,1,2,3,4,5,6], createdAt: today, completionDates: [], archived: false },
  ];
}

function IconFor({ name, size = 17 }: { name: string; size?: number }) {
  const props = { size, strokeWidth: 1.8 };
  if (name === "dumbbell") return <Dumbbell {...props} />;
  if (name === "book") return <BookOpen {...props} />;
  if (name === "heart") return <Heart {...props} />;
  if (name === "brain") return <Brain {...props} />;
  if (name === "wallet") return <Wallet {...props} />;
  if (name === "coffee") return <Coffee {...props} />;
  if (name === "leaf") return <Leaf {...props} />;
  return <Target {...props} />;
}

function PageTitle({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

export default function Home() {
  const [section, setSection] = useState<Section>("Overview");
  const [habits, setHabits] = useState<Habit[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [theme, setTheme] = useState<Theme>("dark");
  const [glass, setGlass] = useState(72);
  const [loaded, setLoaded] = useState(false);
  const [introStage, setIntroStage] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Productivity");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [icon, setIcon] = useState("target");
  const [schedule, setSchedule] = useState<number[]>([0,1,2,3,4,5,6]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(dateKey(new Date()));
  const [timerPreset, setTimerPreset] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerLabel, setTimerLabel] = useState("Focus session");
  const [toast, setToast] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const today = new Date();
  const todayKey = dateKey(today);

  useEffect(() => {
    // Respect the operating system's reduced-motion preference and skip the
    // decorative launch sequence instead of running timers and animations.
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setIntroStage(4);
      return;
    }
    const timers = [
      window.setTimeout(() => { triggerHaptic(12); setIntroStage(1); }, 2000),
      window.setTimeout(() => { triggerHaptic(14); setIntroStage(2); }, 4000),
      window.setTimeout(() => { triggerHaptic([16, 55, 12]); setIntroStage(3); }, 7000),
      window.setTimeout(() => { triggerHaptic(18); setIntroStage(4); }, 10000),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved.habits)) setHabits(saved.habits);
        else setHabits(defaultHabits());
        if (Array.isArray(saved.sessions)) setSessions(saved.sessions);
        if (saved.theme === "dark" || saved.theme === "light" || saved.theme === "adaptive") setTheme(saved.theme);
        if (typeof saved.glass === "number") setGlass(saved.glass);
      } else {
        // Migrate a previously saved HabitFlow habit array when possible.
        let migrated: Habit[] | null = null;
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key || key === STORAGE_KEY) continue;
          try {
            const candidate = JSON.parse(localStorage.getItem(key) || "null");
            if (Array.isArray(candidate) && candidate.length && candidate.every((h) => h && typeof h.name === "string")) {
              migrated = candidate.map((h: any) => ({
                id: String(h.id ?? makeId()), name: h.name, category: h.category ?? "Productivity",
                color: h.color ?? COLORS[0], icon: h.icon ?? "target", description: h.description ?? "",
                schedule: Array.isArray(h.schedule) ? h.schedule : [0,1,2,3,4,5,6],
                createdAt: h.createdAt ?? todayKey,
                completionDates: Array.isArray(h.completionDates) ? h.completionDates : (h.completed ? [todayKey] : []),
                archived: Boolean(h.archived),
              }));
              break;
            }
          } catch { /* Ignore unrelated local storage values. */ }
        }
        setHabits(migrated ?? defaultHabits());
      }
    } catch {
      setHabits(defaultHabits());
    } finally {
      setLoaded(true);
    }
  }, [todayKey]);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ habits, sessions, theme, glass }));
  }, [habits, sessions, theme, glass, loaded]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Keep overlays keyboard-friendly without changing the existing navigation flow.
  useEffect(() => {
    if (!modalOpen && !mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (modalOpen) setModalOpen(false);
      else setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, mobileOpen]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!timerRunning || secondsLeft !== 0) return;
    setTimerRunning(false);
    const completedAt = new Date().toISOString();
    setSessions((current) => [{
      id: makeId(),
      startedAt: new Date(Date.now() - timerPreset * 60000).toISOString(),
      completedAt,
      durationMinutes: timerPreset,
      label: timerLabel
    }, ...current].slice(0, 100));
    setToast("Focus session completed. Nicely done!");
  }, [secondsLeft, timerRunning, timerPreset, timerLabel]);

  // Memoize dashboard calculations so the one-second focus timer does not
  // repeatedly recalculate streaks, weekly completion, and habit filters.
  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const todayMetrics = useMemo(() => {
    const todayDate = parseKey(todayKey);
    const completedToday = activeHabits.filter((h) => h.completionDates.includes(todayKey)).length;
    const dueToday = activeHabits.filter((h) => scheduled(h, todayDate));
    const dueCompleted = dueToday.filter((h) => h.completionDates.includes(todayKey)).length;
    const progress = dueToday.length ? Math.round(dueCompleted / dueToday.length * 100) : 0;
    const currentStreak = activeHabits.length ? Math.max(...activeHabits.map((h) => streakFor(h, todayDate))) : 0;
    const bestStreak = activeHabits.length ? Math.max(...activeHabits.map(bestStreakFor)) : 0;
    return { completedToday, dueToday, dueCompleted, progress, currentStreak, bestStreak };
  }, [activeHabits, todayKey]);
  const { completedToday, dueToday, dueCompleted, progress, currentStreak, bestStreak } = todayMetrics;
  const totalFocus = useMemo(() => sessions.reduce((sum, session) => sum + session.durationMinutes, 0), [sessions]);

  const weekData = useMemo(() => {
    const todayDate = parseKey(todayKey);
    const monday = new Date(todayDate);
    monday.setDate(todayDate.getDate() - mondayIndex(todayDate));
    return WEEKDAYS.map((day, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const key = dateKey(d);
      const due = activeHabits.filter((h) => scheduled(h, d) && h.createdAt <= key);
      const done = due.filter((h) => h.completionDates.includes(key)).length;
      return { day, key, value: due.length ? Math.round(done / due.length * 100) : 0, done, total: due.length, isToday: key === todayKey };
    });
  }, [activeHabits, todayKey]);

  const filteredHabits = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return activeHabits.filter((h) => {
      const matchesSearch = h.name.toLowerCase().includes(normalizedSearch) || h.category.toLowerCase().includes(normalizedSearch);
      const matchesCategory = filter === "All" || h.category === filter;
      return matchesSearch && matchesCategory;
    });
  }, [activeHabits, search, filter]);
  const selected = useMemo(() => parseKey(selectedDate), [selectedDate]);
  const selectedHabits = useMemo(() => activeHabits.filter((h) => h.createdAt <= selectedDate && scheduled(h, selected)), [activeHabits, selectedDate, selected]);
  const selectedDone = useMemo(() => selectedHabits.filter((h) => h.completionDates.includes(selectedDate)), [selectedHabits, selectedDate]);
  const calendarCells = useMemo(() => {
    const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    const monthDays = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
    return [...Array(mondayIndex(monthStart)).fill(null), ...Array.from({ length: monthDays }, (_, i) => i + 1)];
  }, [calendarMonth]);

  function openCreate() {
    setEditingId(null); setName(""); setCategory("Productivity"); setDescription("");
    setColor(COLORS[0]); setIcon("target"); setSchedule([0,1,2,3,4,5,6]); setModalOpen(true);
  }
  function openEdit(h: Habit) {
    setEditingId(h.id); setName(h.name); setCategory(h.category); setDescription(h.description);
    setColor(h.color); setIcon(h.icon); setSchedule(h.schedule); setModalOpen(true);
  }
  function saveHabit() {
    const trimmed = name.trim();
    if (!trimmed) { setToast("Please enter a habit name."); return; }
    if (!schedule.length) { setToast("Choose at least one day."); return; }
    if (editingId) {
      setHabits((list) => list.map((h) => h.id === editingId ? { ...h, name: trimmed, category, description, color, icon, schedule } : h));
      setToast("Habit updated.");
    } else {
      setHabits((list) => [{ id: makeId(), name: trimmed, category, description, color, icon, schedule, createdAt: todayKey, completionDates: [], archived: false }, ...list]);
      setToast("Habit created.");
    }
    setModalOpen(false);
  }
  function toggleHabit(h: Habit, key = todayKey) {
    const completing = !h.completionDates.includes(key);
    if (completing) triggerHaptic([18, 45, 24]);
    setHabits((list) => list.map((item) => item.id !== h.id ? item : {
      ...item, completionDates: item.completionDates.includes(key)
        ? item.completionDates.filter((d) => d !== key)
        : [...item.completionDates, key]
    }));
  }
  function removeHabit(id: string) {
    if (!window.confirm("Delete this habit and its completion history?")) return;
    setHabits((list) => list.filter((h) => h.id !== id));
    setToast("Habit deleted.");
  }
  function archiveHabit(id: string) {
    setHabits((list) => list.map((h) => h.id === id ? { ...h, archived: !h.archived } : h));
  }
  function setPreset(minutes: number) {
    setTimerRunning(false); setTimerPreset(minutes); setSecondsLeft(minutes * 60);
  }
  function resetTimer() { setTimerRunning(false); setSecondsLeft(timerPreset * 60); }
  function exportData() {
    const blob = new Blob([JSON.stringify({ habits, sessions, theme, glass, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "habitflow-backup.json"; a.click();
    URL.revokeObjectURL(url); setToast("Your backup has been exported.");
  }
  function importData(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!Array.isArray(data.habits) || !Array.isArray(data.sessions)) throw new Error("Invalid backup");
        if (!window.confirm("Replace your current HabitFlow data with this backup?")) return;
        setHabits(data.habits); setSessions(data.sessions);
        if (data.theme) setTheme(data.theme);
        if (typeof data.glass === "number") setGlass(data.glass);
        setToast("Backup imported successfully.");
      } catch { setToast("That backup file could not be read."); }
    };
    reader.readAsText(file);
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timerDisplay = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return (
    <main className={`app-shell theme-${theme} ${introStage >= 4 ? "app-ready" : "app-loading"}`} style={{ ["--glass-strength" as string]: glass / 100 }}>
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      {introStage < 4 && <div className={`startup-screen startup-stage-${introStage}`} aria-label="HabitFlow startup animation">
        <div className="startup-glow startup-glow-one" />
        <div className="startup-glow startup-glow-two" />
        <div className="startup-content">
          <div className="startup-word-area" aria-live="polite">
            <span className="startup-h startup-sequence-h">H</span>
            <span className="startup-habit startup-sequence-habit">Habit</span>
            <span className="startup-wordmark startup-sequence-wordmark"><span>Habit</span><span className="startup-flow">Flow</span></span>
          </div>
          <p className="startup-motto startup-sequence-motto">BUILD YOUR MOMENTUM.</p>
          <div className="startup-progress"><span /></div>
        </div>
      </div>}
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark" aria-hidden="true"><span>H</span></div><div><strong>HabitFlow</strong><span>PERSONAL OS</span></div><button className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18}/></button></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list">
          {NAV.map(({ name: item, icon: Icon }) => <button key={item} className={`nav-item ${section === item ? "active" : ""}`} onClick={() => { setSection(item); setMobileOpen(false); }}><Icon size={18}/><span>{item}</span>{item === "My Habits" && <span className="nav-count">{activeHabits.length}</span>}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-quote"><Sparkles size={16}/><p>Small steps, repeated daily, create extraordinary change.</p></div>
          <button className={`nav-item ${section === "Settings" ? "active" : ""}`} onClick={() => { setSection("Settings"); setMobileOpen(false); }}><Settings2 size={18}/><span>Settings</span></button>
          <div className="profile"><div className="avatar">H</div><div><strong>Your workspace</strong><span>Personal account</span></div><MoreHorizontal size={18}/></div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><LayoutDashboard size={19}/></button><div className="breadcrumbs">Workspace <span>/</span> <strong>{section}</strong></div></div>
          <div className="topbar-right"><div className="today-chip"><span className="live-dot"/>{formatDate(today, { month: "short", day: "numeric", year: "numeric" })}</div><button className="icon-button" title="Create habit" onClick={openCreate}><Plus size={18}/></button><button className="avatar top-avatar" title="Workspace">H</button></div>
        </header>

        <div className="content" key={section}>
          {section === "Overview" && <>
            <PageTitle eyebrow="YOUR DAILY COMMAND CENTRE" title="Make today count." description={`A little progress each day adds up. Here's your ${today.toLocaleDateString(undefined, { weekday: "long" })} at a glance.`} action={<button className="primary-button" onClick={openCreate}><Plus size={17}/> New habit</button>}/>
            <div className="hero-grid">
              <div className="panel progress-panel"><div className="panel-top"><div><div className="eyebrow">TODAY'S PROGRESS</div><h2>Your consistency, in motion.</h2></div><span className="soft-pill"><Zap size={13}/> Daily focus</span></div>
                <div className="progress-layout"><div className="progress-ring" style={{ ["--progress" as string]: `${progress * 3.6}deg` }}><div><strong>{progress}%</strong><span>complete</span></div></div><div className="progress-copy"><h3>{progress === 100 ? "Beautifully done." : progress >= 60 ? "You're on a roll." : "Every step matters."}</h3><p>{dueCompleted} of {dueToday.length} scheduled habits completed today.</p><div className="mini-progress"><span style={{ width: `${progress}%` }}/></div><div className="progress-foot"><span>{dueToday.length - dueCompleted} remaining</span><span>{dueToday.length} scheduled</span></div></div></div>
                <div className="progress-bottom"><div><CheckCircle2 size={16}/><span>{completedToday} total habits completed today</span></div><button className="text-button" onClick={() => setSection("My Habits")}>View habits <ArrowRight size={14}/></button></div>
              </div>
              <div className="panel streak-panel"><div className="eyebrow">CONSISTENCY SNAPSHOT</div><div className="streak-main"><div className="streak-icon"><Flame size={23}/></div><div><strong>{currentStreak}</strong><span>day current streak</span></div></div><div className="streak-divider"/><div className="streak-stats"><div><span>Personal best</span><strong>{bestStreak} days</strong></div><div><span>Focus logged</span><strong>{totalFocus} min</strong></div></div><div className="streak-note"><Sparkles size={14}/> Keep your rhythm going.</div></div>
            </div>
            <div className="dashboard-grid">
              <section className="panel habits-panel"><div className="section-head"><div><div className="eyebrow">YOUR ROUTINE</div><h2>Today's habits</h2></div><button className="text-button" onClick={() => setSection("My Habits")}>See all <ArrowRight size={14}/></button></div>
                {dueToday.length ? <div className="habit-list">{dueToday.slice(0, 6).map((h) => <HabitLine key={h.id} habit={h} done={h.completionDates.includes(todayKey)} onToggle={() => toggleHabit(h)} onEdit={() => openEdit(h)}/>)}</div> : <EmptyState title="No habits scheduled today" detail="Add a habit or adjust its schedule to get started." action={openCreate}/>}
                <button className="add-inline" onClick={openCreate}><Plus size={16}/> Add a habit to your routine</button>
              </section>
              <section className="panel week-panel"><div className="section-head"><div><div className="eyebrow">YOUR MOMENTUM</div><h2>This week</h2></div><span className="soft-pill">Mon – Sun</span></div><div className="week-chart">{weekData.map((d) => <button key={d.key} className={`week-column ${d.isToday ? "today" : ""}`} title={`${d.day}: ${d.value}% (${d.done}/${d.total})`} onClick={() => { setSelectedDate(d.key); setCalendarMonth(new Date(parseKey(d.key).getFullYear(), parseKey(d.key).getMonth(), 1)); setSection("Calendar"); }}><div className="bar-track"><span style={{ height: `${Math.max(d.value, d.total ? 5 : 2)}%` }}/></div><span className="week-value">{d.total ? `${d.value}%` : "—"}</span><span className="week-day">{d.day}</span></button>)}</div><div className="chart-caption"><span><i className="legend-dot"/> Completion rate</span><span>Based on recorded habits</span></div><div className="week-summary"><div><strong>{weekData.reduce((s, d) => s + d.done, 0)}</strong><span>completed this week</span></div><div><strong>{Math.round(weekData.reduce((s, d) => s + d.value, 0) / 7)}%</strong><span>daily average</span></div></div></section>
            </div>
            <div className="bottom-grid"><section className="panel insight-panel"><div className="section-head"><div><div className="eyebrow">A SMALL REMINDER</div><h2>Progress over perfection</h2></div><div className="insight-icon"><Sparkles size={18}/></div></div><p>Consistency isn't about having a perfect day. It's about returning to the things that matter, one small action at a time.</p><button className="text-button" onClick={() => setSection("Analytics")}>Explore your progress <ArrowRight size={14}/></button></section><section className="panel focus-summary"><div className="section-head"><div><div className="eyebrow">FOCUS STUDIO</div><h2>Protect your attention</h2></div><div className="focus-icon"><Clock3 size={18}/></div></div><div className="focus-summary-row"><div><strong>{totalFocus}</strong><span>minutes recorded</span></div><div><strong>{sessions.length}</strong><span>completed sessions</span></div><button className="circle-action" onClick={() => setSection("Focus Studio")} aria-label="Open Focus Studio"><ArrowRight size={18}/></button></div></section></div>
          </>}

          {section === "My Habits" && <>
            <PageTitle eyebrow="BUILD YOUR ROUTINE" title="My habits" description="Design a routine that supports the person you're becoming." action={<button className="primary-button" onClick={openCreate}><Plus size={17}/> Create habit</button>}/>
            <div className="panel habit-manager"><div className="manager-toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search habits..."/></div><select className="filter-select" value={filter} onChange={(e) => setFilter(e.target.value)}><option>All</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select><button className={`subtle-button ${showArchived ? "selected" : ""}`} onClick={() => setShowArchived(!showArchived)}>{showArchived ? "Show active" : "Archived"}</button></div>
              <div className="habit-manager-list">{(showArchived ? habits.filter((h) => h.archived) : filteredHabits).map((h) => <HabitManagerRow key={h.id} habit={h} todayKey={todayKey} onToggle={() => toggleHabit(h)} onEdit={() => openEdit(h)} onDelete={() => removeHabit(h.id)} onArchive={() => archiveHabit(h.id)}/>)}
              {(showArchived ? habits.filter((h) => h.archived) : filteredHabits).length === 0 && <EmptyState title={showArchived ? "No archived habits" : "No habits found"} detail={showArchived ? "Archived habits will appear here." : "Try another search or create your first habit."} action={openCreate}/>}</div>
              <div className="manager-footer"><span>{activeHabits.length} active habits</span><span>Changes save automatically</span></div>
            </div>
          </>}

          {section === "Calendar" && <>
            <PageTitle eyebrow="YOUR HISTORY, AT A GLANCE" title="Habit calendar" description="Explore your daily rhythm and celebrate the progress you've recorded." action={<button className="subtle-button" onClick={() => { setSelectedDate(todayKey); setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1)); }}>Today</button>}/>
            <div className="calendar-layout"><section className="panel calendar-panel"><div className="calendar-toolbar"><div><h2>{calendarMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2><p>Select a day to explore your activity.</p></div><div className="month-controls"><button className="icon-button" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft size={18}/></button><button className="icon-button" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight size={18}/></button></div></div>
              <div className="calendar-grid">{WEEKDAYS.map((d) => <div className="calendar-weekday" key={d}>{d}</div>)}{calendarCells.map((day, i) => { if (!day) return <div className="calendar-empty" key={`empty-${i}`}/>; const d = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day); const key = dateKey(d); const due = activeHabits.filter((h) => h.createdAt <= key && scheduled(h, d)); const done = due.filter((h) => h.completionDates.includes(key)).length; const isToday = key === todayKey; const isSelected = key === selectedDate; const pct = due.length ? Math.round(done / due.length * 100) : 0; return <button key={key} className={`calendar-day ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""} ${done ? "has-activity" : ""}`} onClick={() => setSelectedDate(key)}><span className="day-number">{day}</span>{due.length > 0 && <span className="day-meter"><i style={{ width: `${pct}%` }}/></span>}{done > 0 && <span className="day-count">{done}/{due.length}</span>}</button>; })}</div>
              <div className="calendar-legend"><span><i className="legend-dot"/> Recorded completion</span><span><i className="today-outline"/> Today</span></div>
            </section>
            <aside className="panel day-detail"><div className="eyebrow">DAILY DETAILS</div><h2>{formatDate(selected, { weekday: "long", month: "long", day: "numeric" })}</h2><div className="day-score"><strong>{selectedHabits.length ? Math.round(selectedDone.length / selectedHabits.length * 100) : 0}%</strong><span>{selectedDone.length} of {selectedHabits.length} completed</span></div><div className="day-habit-list">{selectedHabits.length ? selectedHabits.map((h) => <div className="day-habit" key={h.id}><span className="tiny-color" style={{ background: h.color }}/><span>{h.name}</span>{h.completionDates.includes(selectedDate) ? <CheckCircle2 className="done-icon" size={17}/> : <Circle size={17} className="undone-icon"/>}</div>) : <p className="muted-copy">No habits were scheduled for this date.</p>}</div>{selectedDate <= todayKey && selectedHabits.length > 0 && <p className="calendar-hint">You can update this day's records by selecting a habit below.</p>}{selectedDate <= todayKey && selectedHabits.map((h) => <button key={h.id} className="day-toggle" onClick={() => toggleHabit(h, selectedDate)}>{h.completionDates.includes(selectedDate) ? "Undo completion" : "Mark completed"} · {h.name}</button>)}</aside></div>
          </>}

          {section === "Analytics" && <>
            <PageTitle eyebrow="MEASURE WHAT MATTERS" title="Your analytics" description="Understand your consistency using the activity you've actually recorded."/>
            <div className="analytics-stats"><StatCard icon={<CheckCircle2/>} label="Completed today" value={`${completedToday}`} detail={`${dueToday.length} scheduled today`}/><StatCard icon={<Flame/>} label="Current streak" value={`${currentStreak} days`} detail={`Best streak: ${bestStreak} days`}/><StatCard icon={<Target/>} label="Active habits" value={`${activeHabits.length}`} detail="Across your routine"/><StatCard icon={<Clock3/>} label="Focus time" value={`${totalFocus} min`} detail={`${sessions.length} completed sessions`}/></div>
            <div className="analytics-grid"><section className="panel analytics-chart"><div className="section-head"><div><div className="eyebrow">DAILY CONSISTENCY</div><h2>This week's completion</h2></div><span className="soft-pill">Live data</span></div><div className="large-chart">{weekData.map((d) => <div className="large-chart-col" key={d.key}><strong>{d.total ? `${d.value}%` : "—"}</strong><div className="large-track"><i style={{ height: `${Math.max(d.value, d.total ? 3 : 0)}%` }}/></div><span>{d.day}</span></div>)}</div></section>
              <section className="panel category-panel"><div className="eyebrow">HABIT MIX</div><h2>By category</h2>{CATEGORIES.filter((c) => activeHabits.some((h) => h.category === c)).map((c) => { const list = activeHabits.filter((h) => h.category === c); const done = list.filter((h) => h.completionDates.includes(todayKey)).length; return <div className="category-row" key={c}><div><span>{c}</span><strong>{done}/{list.length}</strong></div><div className="mini-progress"><span style={{ width: `${list.length ? done / list.length * 100 : 0}%` }}/></div></div>; })}{activeHabits.length === 0 && <p className="muted-copy">Create habits to see category insights.</p>}</section></div>
            <section className="panel heatmap-panel"><div className="section-head"><div><div className="eyebrow">YOUR ACTIVITY</div><h2>Last 30 days</h2></div><span className="soft-pill">Completion history</span></div><div className="heatmap">{Array.from({ length: 30 }, (_, i) => { const d = new Date(today); d.setDate(today.getDate() - (29 - i)); const key = dateKey(d); const due = activeHabits.filter((h) => h.createdAt <= key && scheduled(h, d)); const done = due.filter((h) => h.completionDates.includes(key)).length; const level = due.length ? Math.ceil(done / due.length * 4) : 0; return <button key={key} className={`heat-cell level-${level}`} title={`${formatDate(d)}: ${done}/${due.length}`} onClick={() => { setSelectedDate(key); setCalendarMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSection("Calendar"); }}/>; })}</div><div className="heat-legend"><span>Less</span>{[0,1,2,3,4].map((n) => <i key={n} className={`heat-cell level-${n}`}/>)}<span>More</span></div></section>
          </>}

          {section === "Focus Studio" && <>
            <PageTitle eyebrow="DEEP WORK ENVIRONMENT" title="Focus Studio" description="Create space for meaningful work. One focused session at a time."/>
            <div className="focus-layout"><section className="panel timer-panel"><div className="timer-heading"><span className="soft-pill"><span className="live-dot"/> {timerRunning ? "Session in progress" : "Ready when you are"}</span><h2>{timerLabel}</h2><p>Silence distractions. Give one thing your full attention.</p></div><div className="timer-ring" style={{ ["--timer-progress" as string]: `${((timerPreset * 60 - secondsLeft) / (timerPreset * 60 || 1)) * 360}deg` }}><div><strong>{timerDisplay}</strong><span>{timerRunning ? "FOCUSING" : secondsLeft === 0 ? "COMPLETED" : "MINUTES : SECONDS"}</span></div></div><div className="timer-presets">{[25,50,90].map((n) => <button key={n} className={timerPreset === n ? "preset-active" : ""} onClick={() => setPreset(n)} disabled={timerRunning}>{n} min</button>)}</div><div className="timer-actions">{timerRunning ? <button className="primary-button" onClick={() => setTimerRunning(false)}><Pause size={17}/> Pause</button> : <button className="primary-button" onClick={() => { if (secondsLeft === 0) setSecondsLeft(timerPreset * 60); setTimerRunning(true); }}><Play size={17}/> {secondsLeft === 0 ? "Start again" : "Start focus"}</button>}<button className="subtle-button" onClick={resetTimer}><RotateCcw size={16}/> Reset</button></div><label className="timer-label">SESSION LABEL<input value={timerLabel} onChange={(e) => setTimerLabel(e.target.value)} maxLength={48}/></label></section>
              <aside className="focus-side"><section className="panel focus-metric"><div className="eyebrow">YOUR FOCUS RECORD</div><div className="focus-metric-value"><Clock3 size={20}/><strong>{totalFocus}</strong><span>minutes completed</span></div><div className="focus-metric-foot"><span>{sessions.length} sessions recorded</span><span>{Math.floor(totalFocus / 60)}h {totalFocus % 60}m</span></div></section><section className="panel session-history"><div className="section-head"><div><div className="eyebrow">RECENT WORK</div><h2>Session history</h2></div><span className="soft-pill">{sessions.length}</span></div>{sessions.slice(0, 7).map((s) => <div className="session-row" key={s.id}><div className="session-symbol"><Check size={15}/></div><div><strong>{s.label}</strong><span>{new Date(s.completedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span></div><b>{s.durationMinutes}m</b></div>)}{sessions.length === 0 && <p className="muted-copy">Your completed focus sessions will appear here.</p>}</section></aside></div>
          </>}

          {section === "Settings" && <>
            <PageTitle eyebrow="MAKE IT YOURS" title="Settings" description="Fine-tune your workspace and manage your personal data."/>
            <div className="settings-layout"><section className="panel settings-panel"><div className="settings-section"><div className="settings-heading"><div><h2>Appearance</h2><p>Choose how HabitFlow looks on your device.</p></div><Monitor size={19}/></div><div className="theme-options">{(["dark","light","adaptive"] as Theme[]).map((t) => <button key={t} className={`theme-option ${theme === t ? "theme-selected" : ""}`} onClick={() => setTheme(t)}><div className={`theme-preview ${t}`}><i/><i/><i/></div><span>{t === "adaptive" ? "Adaptive" : t[0].toUpperCase() + t.slice(1)}</span>{theme === t && <CheckCircle2 size={16}/>}</button>)}</div><div className="range-setting"><div><strong>Glass intensity</strong><span>Adjust the translucency of surfaces.</span></div><div className="range-control"><input type="range" min="20" max="100" value={glass} onChange={(e) => setGlass(Number(e.target.value))}/><b>{glass}%</b></div></div></div><div className="settings-section"><div className="settings-heading"><div><h2>Data & privacy</h2><p>Your data is stored locally in this browser.</p></div><Settings2 size={19}/></div><div className="data-actions"><button className="subtle-button" onClick={exportData}><ArrowDownToLine size={16}/> Export backup</button><label className="subtle-button upload-button"><Upload size={16}/> Import backup<input type="file" accept="application/json,.json" onChange={(e) => importData(e.target.files?.[0])}/></label><button className="danger-button" onClick={() => { if (window.confirm("This will permanently clear all habits and focus sessions. Continue?")) { setHabits([]); setSessions([]); setToast("Your local data has been cleared."); } }}><Trash2 size={16}/> Clear all data</button></div></div><div className="settings-section about-section"><div><h2>About HabitFlow</h2><p>Personal productivity, designed around your progress.</p></div><span className="version-tag">VERSION 1.0</span></div></section><aside className="panel settings-aside"><div className="settings-aside-icon"><Sparkles size={22}/></div><h2>Your data stays yours.</h2><p>Habits and focus sessions are saved in this browser. Export a backup whenever you want to keep a copy or move your data.</p><div className="privacy-note"><CheckCircle2 size={16}/> Local-first storage</div></aside></div>
          </>}
        </div>
      </section>

      <nav className="mobile-bottom-nav" aria-label="Primary navigation">
        {NAV.filter(({ name }) => name !== "Focus Studio").map(({ name: item, icon: Icon }) => (
          <button key={item} className={`mobile-bottom-item ${section === item ? "active" : ""}`} onClick={() => { setSection(item); setMobileOpen(false); }} aria-current={section === item ? "page" : undefined}>
            <Icon size={19} strokeWidth={section === item ? 2.35 : 1.8}/><span>{item === "Overview" ? "Home" : item === "My Habits" ? "Habits" : item}</span>
            {item === "My Habits" && activeHabits.length > 0 && <i>{activeHabits.length > 99 ? "99+" : activeHabits.length}</i>}
          </button>
        ))}
      </nav>

      {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}><div className="habit-modal" role="dialog" aria-modal="true" aria-labelledby="habit-modal-title"><div className="modal-head"><div><div className="eyebrow">{editingId ? "REFINE YOUR ROUTINE" : "MAKE IT A HABIT"}</div><h2 id="habit-modal-title">{editingId ? "Edit habit" : "Create a habit"}</h2></div><button className="icon-button" onClick={() => setModalOpen(false)} aria-label="Close"><X size={18}/></button></div><label className="form-label">HABIT NAME<input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Read for 20 minutes" maxLength={60}/></label><label className="form-label">CATEGORY<select value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label><label className="form-label">DESCRIPTION <span className="optional">OPTIONAL</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does this habit mean to you?" rows={2}/></label><div className="form-label">REPEAT ON<div className="weekday-picker">{WEEKDAYS.map((d, i) => <button type="button" key={d} className={schedule.includes(i) ? "weekday-active" : ""} onClick={() => setSchedule((s) => s.includes(i) ? s.filter((n) => n !== i) : [...s, i].sort())}>{d.slice(0,1)}</button>)}</div></div><div className="form-label">ACCENT COLOUR<div className="color-picker">{COLORS.map((c) => <button type="button" key={c} aria-label={`Choose ${c}`} className={color === c ? "color-active" : ""} style={{ background: c }} onClick={() => setColor(c)}/>)}</div></div><div className="modal-actions"><button className="subtle-button" onClick={() => setModalOpen(false)}>Cancel</button><button className="primary-button" onClick={saveHabit}><Check size={16}/>{editingId ? "Save changes" : "Create habit"}</button></div></div></div>}
      {toast && <div className="toast" role="status" aria-live="polite" aria-atomic="true"><CheckCircle2 size={17}/>{toast}</div>}
    </main>
  );
}

function HabitLine({ habit, done, onToggle, onEdit }: { habit: Habit; done: boolean; onToggle: () => void; onEdit: () => void }) {
  return <div className={`habit-line ${done ? "habit-done" : ""}`}><button className="check-control" onClick={onToggle} aria-label={done ? `Undo ${habit.name}` : `Complete ${habit.name}`}>{done ? <CheckCircle2 size={21}/> : <Circle size={21}/>}</button><div className="habit-symbol" style={{ color: habit.color, background: `${habit.color}19` }}><IconFor name={habit.icon}/></div><div className="habit-line-copy"><strong>{habit.name}</strong><span>{habit.category}</span></div><div className="habit-streak"><Flame size={14}/>{streakFor(habit, new Date())}</div><button className="row-more" onClick={onEdit} aria-label={`Edit ${habit.name}`}><Pencil size={15}/></button></div>;
}
function HabitManagerRow({ habit, todayKey, onToggle, onEdit, onDelete, onArchive }: { habit: Habit; todayKey: string; onToggle: () => void; onEdit: () => void; onDelete: () => void; onArchive: () => void }) {
  const done = habit.completionDates.includes(todayKey);
  return <div className="manager-row"><button className={`check-control ${done ? "checked" : ""}`} onClick={onToggle} aria-label="Toggle completion">{done ? <CheckCircle2 size={21}/> : <Circle size={21}/>}</button><div className="habit-symbol" style={{ color: habit.color, background: `${habit.color}19` }}><IconFor name={habit.icon}/></div><div className="manager-habit-copy"><strong>{habit.name}</strong><span>{habit.category} · {habit.schedule.length === 7 ? "Every day" : habit.schedule.map((d) => WEEKDAYS[d]).join(", ")}</span></div><div className="manager-stats"><span><Flame size={14}/>{streakFor(habit, new Date())} day streak</span><span>{habit.completionDates.length} completions</span></div><div className="manager-actions"><button className="row-more" onClick={onEdit} title="Edit"><Pencil size={15}/></button><button className="row-more" onClick={onArchive} title={habit.archived ? "Restore" : "Archive"}><MoreHorizontal size={16}/></button><button className="row-more danger-hover" onClick={onDelete} title="Delete"><Trash2 size={15}/></button></div></div>;
}
function StatCard({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) {
  return <div className="panel stat-card"><div className="stat-icon">{icon}</div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}
function EmptyState({ title, detail, action }: { title: string; detail: string; action: () => void }) {
  return <div className="empty-state"><div className="empty-icon"><Sparkles size={20}/></div><strong>{title}</strong><p>{detail}</p><button className="text-button" onClick={action}><Plus size={14}/> Create habit</button></div>;
}
