"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, Link2, Plus, RefreshCw, RotateCcw, Send, ShieldOff, Smartphone, Users, X } from "lucide-react";
import { adminCall, errorMessage } from "@/lib/client";
import { cn, formatDateTime, type AdminSettings, type GuardianRecord, type ResponseRecord } from "@/lib/shared";
import { Chip, ClayIcon, EmptyState, ProgressBar, Spinner } from "../ui";

function copyText(text: string) {
  return (
    navigator.clipboard
      ?.writeText(text)
      .then(() => true)
      .catch(() => false) ?? Promise.resolve(false)
  );
}

function downloadCodes(rows: GuardianRecord[]) {
  const header = "اسم الطالبة,الشعبة,كود المتابعة,الحالة,طريقة الربط,تاريخ الربط,ملاحظة";
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = rows
    .map((g) => [g.studentName, g.section, g.code, g.status === "active" ? "مفعّل" : "موقوف", g.source === "auto" ? "تلقائي" : "يدوي", formatDateTime(g.createdAt), g.note ?? ""].map(esc).join(","))
    .join("\r\n");
  const blob = new Blob(["\uFEFF" + header + "\r\n" + body], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "athar-parent-codes.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function GuardiansPanel({
  responses,
  settings,
  onSettings,
}: {
  responses: ResponseRecord[];
  settings: AdminSettings;
  onSettings: (s: AdminSettings) => void;
}) {
  const [list, setList] = useState<GuardianRecord[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", section: settings.sections[0] ?? "", note: "" });
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await adminCall<{ guardians: GuardianRecord[] }>("guardians");
      setList(r.guardians);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const map = new Map<string, { total: number; last: string }>();
    for (const r of responses) {
      const key = `${r.studentName}|${r.section}`;
      const cur = map.get(key) ?? { total: 0, last: r.createdAt };
      map.set(key, { total: cur.total + 1, last: cur.last < r.createdAt ? r.createdAt : cur.last });
    }
    return map;
  }, [responses]);

  const linkedStudents = useMemo(() => new Set(responses.map((r) => `${r.studentName}|${r.section}`)), [responses]);

  async function run(action: Parameters<typeof adminCall>[0], payload: Record<string, unknown>, key?: number) {
    setBusy(key !== undefined ? `${action}:${key}` : action);
    setError("");
    try {
      const r = await adminCall<{ guardian?: GuardianRecord }>(action, payload);
      if (r.guardian && list) {
        setList(list.some((g) => g.id === r.guardian!.id) ? list.map((g) => (g.id === r.guardian!.id ? r.guardian! : g)) : [r.guardian, ...list]);
      } else {
        await load();
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
    }
  }

  async function toggleAccess() {
    setBusy("access");
    try {
      const r = await adminCall<{ settings: AdminSettings }>("save-settings", { parentAccess: !settings.parentAccess });
      onSettings(r.settings);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
    }
  }

  const rows = (list ?? []).filter((g) => showAll || g.status === "active");
  const shown = rows.slice(0, 60);

  return (
    <div className="space-y-5">
      {/* الشرح + التفعيل */}
      <div className="clay-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <ClayIcon icon={Users} size="lg" />
            <div>
              <h3 className="font-display text-xl font-bold text-deep">ربط أولياء الأمور بمستوى ابنتهم</h3>
              <p className="mt-0.5 max-w-2xl text-sm leading-7 text-plum/75">
                لكل طالبة «كود متابعة» من 6 رموز. يُرسل الكود للطالبة أو لولي أمرها، فيُدخله ولي الأمر في صفحة «متابعة ولي الأمر» ليطلع على
                تقرير مستوى ابنته (قراءة فقط).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleAccess}
            disabled={busy === "access"}
            className={cn(
              "flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition",
              settings.parentAccess ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200" : "bg-amber-50 text-amber-900 ring-1 ring-amber-200",
            )}
          >
            {busy === "access" ? <Spinner /> : <ShieldOff size={16} />}
            {settings.parentAccess ? "وصول أولياء الأمور: مُفعّل" : "وصول أولياء الأمور: متوقف"}
          </button>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {[
            { n: 1, t: "يُنشأ الكود تلقائياً", d: "عند أول استرسال للطالبة في المنصة، أو أضيفيه يدوياً من الأسفل قبل بداية الفصل." },
            { n: 2, t: "أرسلي الكود للأسرة", d: "استخدمي زر «واتساب» لنسخ رسالة جاهزة فيها الكود ورابط الصفحة، أو صدّري الأكواد كلها CSV." },
            { n: 3, t: "ولي الأمر يطلع على المستوى", d: `يفتح ${typeof window !== "undefined" ? window.location.host : "رابط المنصة"}/parent ويدخل الكود — تقرير مبسّط لا يسمح بالتعديل.` },
          ].map((s) => (
            <div key={s.n} className="clay-panel flex gap-3 p-4">
              <span className="clay-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl font-bold">
                <span className="relative z-10">{s.n}</span>
              </span>
              <div>
                <p className="font-bold text-deep">{s.t}</p>
                <p className="mt-0.5 text-[13px] leading-6 text-plum/75">{s.d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* إضافة يدوية */}
      <div className="clay-card p-5 sm:p-6">
        <h4 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-deep">
          <Plus size={18} /> ربط ولي أمر طالبة (يدوياً)
        </h4>
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr_1.4fr_auto]">
          <input className="clay-input" placeholder="اسم الطالبة (ثلاثي)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select className="clay-input" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>
            {settings.sections.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input className="clay-input" placeholder="ملاحظة (اختياري): جوال ولي الأمر..." value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          <button
            type="button"
            className="clay-btn"
            disabled={busy === "guardian-create" || form.name.trim().length < 3}
            onClick={async () => {
              await run("guardian-create", { studentName: form.name, section: form.section, note: form.note });
              setForm({ name: "", section: form.section, note: "" });
              void load();
            }}
          >
            {busy === "guardian-create" ? <Spinner /> : <Send size={16} />} إنشاء الربط
          </button>
        </div>
        <p className="mt-2 text-xs text-mauve">
          عدد الطالبات اللاتي أرسلن استجابات: {linkedStudents.size} — يمكن توزيع الأكواد لهن من الجدول مباشرة.
        </p>
      </div>

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</p>}

      {/* الجدول */}
      {list === null ? (
        <div className="clay-card h-40 animate-pulse" />
      ) : rows.length === 0 ? (
        <EmptyState icon={Link2} title="لا توجد أكواد مرتبطة بعد" text="ستُنشأ الأكواد تلقائياً مع أول استجابة من كل طالبة، أو أضيفيها يدوياً بالأعلى." />
      ) : (
        <div className="clay-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table-clay w-full min-w-[860px] text-sm">
              <thead>
                <tr>
                  <th>الطالبة</th>
                  <th>كود المتابعة</th>
                  <th>الإرسالات</th>
                  <th>آخر نشاط</th>
                  <th>الحالة</th>
                  <th>ملاحظات</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((g) => {
                  const c = counts.get(`${g.studentName}|${g.section}`);
                  const shareText = `السلام عليكم،\nمتابعة مستوى الطالبة: ${g.studentName} (${g.section})\nكود المتابعة: ${g.code}\nالرابط: ${typeof window !== "undefined" ? window.location.origin : ""}/parent`;
                  return (
                    <tr key={g.id}>
                      <td>
                        <p className="font-bold text-deep">{g.studentName}</p>
                        <p className="text-xs text-mauve">{g.section}</p>
                      </td>
                      <td>
                        <span dir="ltr" className="inline-block rounded-xl bg-lilac-100 px-3 py-1.5 font-mono text-base font-extrabold tracking-[0.2em] text-plum ring-1 ring-lilac">
                          {g.code}
                        </span>
                      </td>
                      <td>
                        {c ? (
                          <div className="w-24">
                            <p className="font-bold text-deep">{c.total}</p>
                            <ProgressBar value={Math.min(100, c.total * 8)} tone="mauve" className="mt-1 h-1.5" />
                          </div>
                        ) : (
                          <span className="text-mauve">لم ترسل بعد</span>
                        )}
                      </td>
                      <td className="text-xs text-plum/75">{c ? formatDateTime(c.last) : "—"}</td>
                      <td>
                        <Chip tone={g.status === "active" ? "success" : "danger"}>{g.status === "active" ? "مفعّل" : "موقوف"}</Chip>
                        <Chip tone="white" className="mr-1">
                          {g.source === "auto" ? "تلقائي" : "يدوي"}
                        </Chip>
                      </td>
                      <td className="max-w-[160px] truncate text-xs text-plum/70" title={g.note ?? ""}>
                        {g.note ?? "—"}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            className="clay-btn-soft clay-btn-sm"
                            onClick={async () => {
                              if (await copyText(g.code)) {
                                setCopiedId(g.id);
                                setTimeout(() => setCopiedId(null), 1800);
                              }
                            }}
                          >
                            {copiedId === g.id ? <Check size={14} /> : <Copy size={14} />} {copiedId === g.id ? "نُسخ" : "الكود"}
                          </button>
                          <button
                            type="button"
                            className="clay-btn-soft clay-btn-sm"
                            onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener")}
                          >
                            <Smartphone size={14} /> واتساب
                          </button>
                          <button type="button" className="clay-btn-soft clay-btn-sm" disabled={busy === `guardian-rotate:${g.id}`} onClick={() => run("guardian-rotate", { id: g.id }, g.id)}>
                            <RefreshCw size={14} /> كود جديد
                          </button>
                          <button
                            type="button"
                            className="clay-btn-soft clay-btn-sm"
                            disabled={busy === `guardian-status:${g.id}`}
                            onClick={() => run("guardian-status", { id: g.id, status: g.status === "active" ? "revoked" : "active" }, g.id)}
                          >
                            {g.status === "active" ? <X size={14} /> : <RotateCcw size={14} />} {g.status === "active" ? "إيقاف" : "تفعيل"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-lilac/50 bg-lilac-50 px-4 py-3 text-sm">
            <span className="font-bold text-mauve">
              {rows.length} ربط {rows.length !== list.length ? `(من أصل ${list.length})` : ""}
            </span>
            <div className="flex flex-wrap gap-2">
              {list.length > 60 && (
                <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? "عرض المفعّل فقط" : "عرض الجميع"}
                </button>
              )}
              <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => downloadCodes(list)}>
                <Copy size={14} /> تصدير الأكواد CSV
              </button>
              <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => void load()}>
                <RefreshCw size={14} /> تحديث
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="clay-panel flex flex-wrap items-center gap-4 p-5 text-sm leading-7 text-plum/85">
        <ClayIcon icon={ShieldOff} size="sm" tone="mauve" />
        <p className="min-w-[260px] flex-1">
          خصوصيات الطالبات: التقرير يعرض المستوى والأعمال فقط لولي الأمر الذي يملك الكود، ولا يظهر أي بيانات لطالبات أخريات. يمكن إيقاف الكود في أي
          لحظة (مثلاً في نهاية الفصل) فيصبح غير صالح فوراً.
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {["قراءة فقط", "بدون إنشاء حساب", "لا يظهر رقم الجوال", "قابل للإيقاف"].map((t) => (
            <li key={t}>
              <Chip tone="lilac">{t}</Chip>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
