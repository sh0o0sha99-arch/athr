"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { BarChart3, ClipboardList, Download, Layers, LogOut, Printer, RefreshCw, Search, Settings, Users, X } from "lucide-react";
import { AuthError, adminCall, adminLogout, errorMessage, getLastSeen, markSeen } from "@/lib/client";
import { EMPTY_FILTERS, applyFilters, downloadCSV, type Filters } from "@/lib/analytics";
import type { AdminSettings, PathKind, ResponseRecord, Unit } from "@/lib/shared";
import { cn } from "@/lib/shared";
import { Spinner } from "../ui";
import { TeacherLoginForm } from "../site-chrome";
import { AnalyticsPanel } from "./analytics-panel";
import { GuardiansPanel } from "./guardians-panel";
import { ResponsesPanel } from "./responses-panel";
import { UnitsEditor } from "./units-editor";
import { SettingsPanel } from "./settings-panel";

export type AdminData = { responses: ResponseRecord[]; units: Unit[]; settings: AdminSettings };

export function useAdminData() {
  const [auth, setAuth] = useState<"checking" | "guest" | "ok">("checking");
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /* طلب واحد يجلب الاستجابات والوحدات والإعدادات معاً (أقل نقاط فشل) */
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await adminCall<AdminData>("bootstrap");
      setData({ responses: r.responses, units: r.units, settings: r.settings });
      setAuth("ok");
    } catch (e) {
      if (e instanceof AuthError) {
        setAuth("guest");
        setData(null);
      } else setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await adminLogout();
    setData(null);
    setAuth("guest");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { auth, data, setData, loading, error, load, logout };
}

export function GuestLogin({ onSuccess }: { onSuccess: () => void }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      <div className="clay-card p-6 sm:p-8">
        <h1 className="mb-1 font-display text-2xl font-semibold text-deep">لوحة تحكم المعلمة</h1>
        <p className="mb-6 text-sm text-plum/75">هذه الصفحة محمية بكلمة مرور — يرجى تسجيل الدخول للمتابعة.</p>
        <TeacherLoginForm onSuccess={onSuccess} />
      </div>
    </div>
  );
}

export function AdminLoading({ error, retry }: { error?: string; retry?: () => void }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      {error ? (
        <div className="clay-card space-y-4 p-8">
          <p className="font-bold text-rose-800">{error}</p>
          {retry && (
            <button type="button" className="clay-btn" onClick={retry}>
              <RefreshCw size={16} /> إعادة المحاولة
            </button>
          )}
        </div>
      ) : (
        <p className="flex items-center justify-center gap-3 font-bold text-plum">
          <Spinner /> جارٍ تحميل لوحة التحكم...
        </p>
      )}
    </div>
  );
}

type Tab = "analytics" | "responses" | "guardians" | "units" | "settings";
const TABS: { key: Tab; label: string; icon: LucideIcon }[] = [
  { key: "analytics", label: "لوحة المؤشرات والتحليل", icon: BarChart3 },
  { key: "responses", label: "الاستجابات والأعمال", icon: ClipboardList },
  { key: "guardians", label: "ربط أولياء الأمور", icon: Users },
  { key: "units", label: "الوحدات والمهارات", icon: Layers },
  { key: "settings", label: "الإعدادات والربط", icon: Settings },
];

export function TeacherApp() {
  const { auth, data, setData, loading, error, load, logout } = useAdminData();
  const [tab, setTab] = useState<Tab>("analytics");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

  const filtered = useMemo(() => (data ? applyFilters(data.responses, filters) : []), [data, filters]);
  const sections = useMemo(
    () => (data ? Array.from(new Set([...data.settings.sections, ...data.responses.map((r) => r.section)])) : []),
    [data],
  );

  /* شارة «جديد منذ زيارتكِ السابقة» */
  const [since] = useState(() => getLastSeen());
  const [seenTick, setSeenTick] = useState(0);
  useEffect(() => {
    if (auth === "ok" && data) setSeenTick(markSeen());
  }, [auth, data]);
  const newCount = useMemo(() => {
    if (!data || seenTick === 0) return 0;
    return data.responses.filter((r) => new Date(r.createdAt).getTime() > since).length;
  }, [data, since, seenTick]);

  if (auth === "guest") return <GuestLogin onSuccess={() => void load()} />;
  if (!data) return <AdminLoading error={error} retry={() => void load()} />;

  const query = new URLSearchParams();
  (Object.entries(filters) as [keyof Filters, string][]).forEach(([k, v]) => {
    if (v) query.set(k, v);
  });
  const reportHref = `/teacher/report${query.toString() ? `?${query.toString()}` : ""}`;
  const activeFilters = Boolean(filters.unitId || filters.section || filters.path || filters.q);
  const dateTag = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div className="clay-card relative overflow-hidden p-6 sm:p-8">
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="relative h-24 w-24 shrink-0">
            <Image src="/images/teacher.jpg" alt="" fill sizes="96px" className="object-contain mix-blend-multiply soft-edge" priority />
          </div>
          <div className="min-w-[240px] flex-1">
            <p className="text-sm font-extrabold text-mauve">مرحباً {data.settings.teacherName} 🌷</p>
            <h1 className="font-display text-3xl font-semibold text-deep">لوحة تحكم المعلمة</h1>
            <p className="mt-1 text-plum/75">تحليل نواتج التعلم • الخطط العلاجية والإثرائية • قياس أثر التحسين بعد التطبيق</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void load()} className="clay-btn-soft clay-btn-sm" disabled={loading}>
              {loading ? <Spinner /> : <RefreshCw size={15} />} تحديث
            </button>
            <button type="button" onClick={() => downloadCSV(filtered, `athar-digital-${dateTag}.csv`)} className="clay-btn-soft clay-btn-sm">
              <Download size={15} /> تصدير CSV
            </button>
            <Link href={reportHref} className="clay-btn clay-btn-sm">
              <Printer size={15} /> طباعة تقرير الشواهد
            </Link>
            <button type="button" onClick={() => void logout()} className="clay-btn-soft clay-btn-sm">
              <LogOut size={15} /> خروج
            </button>
          </div>
        </div>
      </div>

      <div className="clay-card flex gap-1.5 overflow-x-auto p-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "flex min-w-max items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition",
              tab === t.key ? "bg-orchid text-blush shadow" : "text-plum hover:bg-lilac-100",
            )}
          >
            <t.icon size={17} /> {t.label}
            {t.key === "responses" && newCount > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-extrabold text-white">{newCount}</span>
            )}
          </button>
        ))}
      </div>

      {(tab === "analytics" || tab === "responses") && (
        <div className="clay-card flex flex-wrap items-end gap-3 p-4">
          <label className="min-w-[220px] flex-[2]">
            <span className="mb-1 block text-xs font-bold text-mauve">بحث</span>
            <span className="relative block">
              <Search size={17} className="absolute right-3 top-1/2 -translate-y-1/2 text-mauve" />
              <input
                className="clay-input pr-10"
                placeholder="ابحثي باسم الطالبة أو المهارة أو الوحدة..."
                value={filters.q}
                onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              />
            </span>
          </label>
          <label className="min-w-[170px] flex-1">
            <span className="mb-1 block text-xs font-bold text-mauve">الوحدة</span>
            <select className="clay-input" value={filters.unitId} onChange={(e) => setFilters((f) => ({ ...f, unitId: e.target.value }))}>
              <option value="">جميع الوحدات</option>
              {data.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.title}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-[150px] flex-1">
            <span className="mb-1 block text-xs font-bold text-mauve">الشعبة</span>
            <select className="clay-input" value={filters.section} onChange={(e) => setFilters((f) => ({ ...f, section: e.target.value }))}>
              <option value="">جميع الشعب</option>
              {sections.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-[150px] flex-1">
            <span className="mb-1 block text-xs font-bold text-mauve">المسار</span>
            <select
              className="clay-input"
              value={filters.path}
              onChange={(e) => setFilters((f) => ({ ...f, path: e.target.value as "" | PathKind }))}
            >
              <option value="">جميع المسارات</option>
              <option value="remedial">المسار العلاجي</option>
              <option value="enrichment">المسار الإثرائي</option>
            </select>
          </label>
          {activeFilters && (
            <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => setFilters(EMPTY_FILTERS)}>
              <X size={15} /> مسح الفلاتر
            </button>
          )}
          <span className="pb-2 text-xs font-bold text-mauve">
            {filtered.length} من {data.responses.length} استجابة
          </span>
        </div>
      )}

      <div key={tab} className="animate-fade-up">
        {tab === "analytics" && <AnalyticsPanel rows={filtered} units={data.units} threshold={data.settings.threshold} />}
        {tab === "responses" && (
          <ResponsesPanel
            rows={filtered}
            sinceMs={since}
            reportHref={reportHref}
            onUpdate={(rec) => setData((d) => (d ? { ...d, responses: d.responses.map((r) => (r.id === rec.id ? rec : r)) } : d))}
            onDelete={(id) => setData((d) => (d ? { ...d, responses: d.responses.filter((r) => r.id !== id) } : d))}
          />
        )}
        {tab === "guardians" && (
          <GuardiansPanel
            responses={data.responses}
            settings={data.settings}
            onSettings={(settings) => setData((d) => (d ? { ...d, settings } : d))}
          />
        )}
        {tab === "units" && <UnitsEditor units={data.units} onSaved={(units) => setData((d) => (d ? { ...d, units } : d))} />}
        {tab === "settings" && (
          <SettingsPanel
            settings={data.settings}
            responses={data.responses}
            onSaved={(settings) => setData((d) => (d ? { ...d, settings } : d))}
            onReload={() => void load()}
          />
        )}
      </div>
    </div>
  );
}
