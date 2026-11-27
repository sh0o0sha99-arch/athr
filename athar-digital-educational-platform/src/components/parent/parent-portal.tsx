"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Info,
  KeyRound,
  LifeBuoy,
  Lightbulb,
  Printer,
  Rocket,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { normalizeCode, feedbackFor, formatDateTime, signed, type ParentReport } from "@/lib/shared";
import { errorMessage } from "@/lib/client";
import { Chip, ClayIcon, CountUp, ProgressBar, ScoreRing, SectionTitle, Spinner } from "../ui";

type LookupReply = {
  ok: boolean;
  error?: string;
  message?: string;
  enabled?: boolean;
  report?: ParentReport;
  note?: string | null;
};

export function ParentPortal() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [report, setReport] = useState<ParentReport | null>(null);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    fetch("/api/parent", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: LookupReply) => setEnabled(d.enabled !== false))
      .catch(() => setEnabled(true));
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const c = normalizeCode(code);
    if (c.length < 6) {
      setError("أدخلي الكود كاملاً (6 رموز) كما وصلكِ من المعلمة");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/parent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: c }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({ ok: false }))) as LookupReply;
      if (!res.ok || !data.ok) throw new Error(data.error || "تعذّر التحقق من الكود — أعيدي المحاولة بعد قليل");
      if (data.message) setNotice(data.message);
      if (data.report) setReport(data.report);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (report) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => setReport(null)}>
            <ArrowRight size={15} /> تغيير الكود / طالبة أخرى
          </button>
          <button type="button" className="clay-btn clay-btn-sm" onClick={() => window.print()}>
            <Printer size={15} /> طباعة التقرير / حفظ PDF
          </button>
        </div>
        <ParentReportView report={report} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <SectionTitle
        center
        eyebrow="خدمة أولياء الأمور"
        title="اطّلع على مستوى ابنتكِ في التقنية الرقمية"
        subtitle="أدخلي «كود المتابعة» الذي تسلّمتِه من المدرسة أو من المعلمة. عند الدخول يظهر إشعار بأحدث نتيجة للابنة، ثم تقرير مبسّط لمستواها: نقاط القوة، المهارات التي تحتاج دعماً، أثر الخطة العلاجية/الإثرائية، وأعمالها المقدَّمة."
      />

      {!enabled && (
        <p className="clay-card p-4 text-center text-sm font-bold text-amber-800">
          ميزة متابعة أولياء الأمور متوقفة حالياً من لوحة المعلمة — يرجى التنسيق معها لإعادة تفعيلها.
        </p>
      )}

      <form onSubmit={submit} className="clay-card space-y-4 p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <ClayIcon icon={KeyRound} size="lg" />
          <div>
            <p className="font-display text-lg font-bold text-deep">كود المتابعة</p>
            <p className="text-sm text-plum/75">6 رموز (حروف لاتينية كبيرة وأرقام) — مثال: K7QM2X</p>
          </div>
        </div>
        <input
          dir="ltr"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          maxLength={12}
          autoComplete="off"
          spellCheck={false}
          placeholder="• • • • • •"
          className="w-full rounded-2xl border-2 border-lilac bg-white py-4 text-center font-mono text-3xl font-extrabold tracking-[0.45em] text-deep outline-none transition focus:border-mauve focus:ring-4 focus:ring-lilac/50"
        />
        {error && <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-800">{error}</p>}
        {notice && <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-900">{notice}</p>}
        <button type="submit" className="clay-btn w-full" disabled={busy || !enabled}>
          {busy ? <Spinner /> : <TrendingUp size={18} />} عرض تقرير المستوى
        </button>
        <p className="flex items-start gap-2 text-xs leading-6 text-mauve">
          <ShieldCheck size={15} className="mt-0.5 shrink-0" />
          التقرير للاطلاع فقط ولا يمكن من خلاله تعديل أي بيانات، ولن يُحفظ الكود على هذا الجهاز بعد إغلاق الصفحة.
        </p>
      </form>

      <div className="clay-card space-y-3 p-6">
        <p className="flex items-center gap-2 font-display text-lg font-bold text-deep">
          <Info size={18} className="text-mauve" /> كيف أحصل على الكود؟
        </p>
        <ul className="space-y-2.5 text-sm leading-7 text-plum/85">
          {[
            "يُنشأ الكود تلقائياً للطالبة عند أول نشاط لها في المنصة، وتظهر له بطاقة «مشاركة ولي الأمر» في صفحتها الرئيسية.",
            "أو تسلّمينه من المعلمة / المرشدة الطلابية في بداية الفصل (يمكن توزيعه عبر مجموعات الصف).",
            "إذا تغيّر الكود أو أُوقف من المعلمة، ستحتاجين إلى الكود الجديد.",
          ].map((t, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="clay-icon mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[11px] font-bold">
                <span className="relative z-10">{i + 1}</span>
              </span>
              {t}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ============================== عرض التقرير ============================== */

function ParentReportView({ report }: { report: ParentReport }) {
  const o = report.overall;
  const tone = report.overall.level === "excellent" ? "success" : report.overall.level === "good" ? "info" : report.overall.level === "developing" ? "warning" : "danger";
  const fb = useMemo(() => feedbackFor(o.avgPre, o.avgPost ?? o.avgPre ?? 0), [o.avgPre, o.avgPost]);
  const latestResult = report.activities.find((activity) => activity.kind === "test") ?? null;
  const gentleFeedback =
    o.improvement !== null && o.improvement <= 0
      ? "نتيجة اليوم لا تحدد قدرات ابنتكِ ولا مستقبلها؛ كل محاولة فرصة جديدة للتعلم. تشجيعكِ واحتفاؤكِ بتقدمها الصغير يصنعان فرقاً كبيراً."
      : fb.message;
  const unitTotal = report.units.length;

  return (
    <article className="clay-card space-y-7 overflow-hidden p-6 sm:p-9 print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none">
      <header className="avoid-break flex flex-wrap items-start justify-between gap-5 border-b border-lilac/60 pb-6">
        <div>
          <Chip tone="plum">
            <Sparkles size={12} /> تقرير متابعة ولي الأمر
          </Chip>
          <h1 className="mt-3 font-display text-3xl font-bold text-deep">{report.studentName}</h1>
          <p className="mt-1 text-plum/75">
            {report.section} • مادة التقنية الرقمية — الصف الأول الثانوي
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Chip tone={tone as "success"} className="text-sm">
            المستوى العام: {o.levelLabel}
          </Chip>
          <p className="text-xs text-mauve">تاريخ التقرير: {formatDateTime(report.generatedAt)}</p>
        </div>
      </header>

      <p className="avoid-break rounded-2xl bg-lilac-100/70 p-4 text-[15px] leading-8 text-plum">
        <b className="font-display">خلاصة: </b>
        {o.levelNote} بدأتِ {o.startedUnits} {unitTotal === 1 ? "وحدة" : "وحدات"} من وحدات المنهج، وأكملتِ {o.completedUnits} منها بالاختبار البعدي
        {o.projects > 0 ? `، وقدّمتِ ${o.projects} عملًا إثرائيًا` : ""}.
      </p>

      {latestResult && (
        <section
          aria-live="polite"
          className="avoid-break flex flex-wrap items-start gap-3 rounded-2xl border border-lilac/70 bg-[linear-gradient(135deg,#fff,#f3edf9)] p-5 shadow-[0_12px_24px_-18px_rgba(118,90,115,0.5)]"
        >
          <ClayIcon icon={Bell} size="sm" tone="lilac" />
          <div className="min-w-[220px] flex-1">
            <p className="font-display text-base font-extrabold text-deep">إشعار ولي الأمر بالنتيجة</p>
            <p className="mt-1 text-sm font-bold leading-7 text-plum">{latestResult.text}</p>
            <p className="mt-0.5 text-xs text-mauve">آخر نتيجة مسجلة • {formatDateTime(latestResult.at)}</p>
          </div>
          <Chip tone={o.improvement !== null && o.improvement > 0 ? "success" : "lilac"}>
            {o.improvement !== null && o.improvement > 0 ? `تحسّن ${signed(o.improvement)}` : "نواصل التقدم معاً"}
          </Chip>
        </section>
      )}

      <section className="avoid-break grid items-center gap-6 md:grid-cols-[auto_1fr]">
        <div className="mx-auto">
          <ScoreRing value={o.avgPost ?? o.avgPre ?? 0} size={160} label="بعد الخطة" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { l: "متوسط الاختبار القبلي", v: o.avgPre, s: "%" },
            { l: "متوسط الاختبار البعدي", v: o.avgPost, s: "%" },
            { l: "مقدار التحسن", v: o.improvement, signed: true },
            { l: "نسبة الإنجاز", v: o.completionRate, s: "%" },
          ].map((k) => (
            <div key={k.l} className="clay-inset p-4 text-center">
              <p className="text-xs font-bold text-mauve">{k.l}</p>
              <p className="mt-1 font-display text-2xl font-bold text-deep">
                {k.v === null || k.v === undefined ? "—" : k.signed ? <CountUp value={k.v} prefix={k.v > 0 ? "+" : ""} /> : <CountUp value={k.v} suffix={k.s ?? ""} />}
              </p>
            </div>
          ))}
        </div>
      </section>

      {o.avgPre !== null && o.avgPost !== null && (
        <section className="avoid-break clay-panel p-5">
          <div className="mb-3 flex items-center gap-2">
            <ClayIcon icon={TrendingUp} size="sm" />
            <h2 className="font-display text-lg font-bold text-deep">أثر الخطة العلاجية / الإثرائية على مستوى الابنة</h2>
          </div>
          <div className="space-y-3">
            {[
              { l: "قبل تطبيق الخطة", v: o.avgPre, tone: "lilac" as const },
              { l: "بعد تطبيق الخطة", v: o.avgPost, tone: "plum" as const },
            ].map((row) => (
              <div key={row.l}>
                <div className="mb-1 flex justify-between text-sm font-bold">
                  <span className="text-plum">{row.l}</span>
                  <span className="text-deep">{row.v}%</span>
                </div>
                <ProgressBar value={row.v} tone={row.tone} className="h-3.5" />
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-2 text-sm leading-7 text-plum/85">
            <CheckCircle2 size={17} className="mt-1 shrink-0 text-emerald-600" />
            <span>
              <b>{fb.title}</b> — {gentleFeedback} {o.relativeGain !== null ? `(نسبة التحسن ${o.relativeGain}% مقارنة ببداية الوحدة)` : ""}.
            </span>
          </p>
        </section>
      )}

      <section className="avoid-break">
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-deep">
          <ClayIcon icon={BookOpen} size="xs" tone="mauve" /> مستوى الأداء في كل وحدة
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          {report.units.map((u) => {
            const post = u.post ?? u.pre ?? 0;
            return (
              <div key={u.unitTitle} className="clay-panel p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold leading-6 text-deep">{u.unitTitle}</p>
                  {u.path && <Chip tone={u.path === "remedial" ? "mauve" : "plum"}>{u.path === "remedial" ? "خطة علاجية" : "خطة إثرائية"}</Chip>}
                </div>
                <div className="mt-3 space-y-2 text-xs font-bold">
                  <div className="flex items-center gap-2 text-mauve">
                    <span className="w-9">قبل</span>
                    <ProgressBar value={u.pre ?? 0} tone="lilac" />
                    <span className="w-9 text-left text-deep">{u.pre === null ? "—" : `${u.pre}%`}</span>
                  </div>
                  <div className="flex items-center gap-2 text-mauve">
                    <span className="w-9">بعد</span>
                    <ProgressBar value={post} />
                    <span className="w-9 text-left text-deep">{u.post === null ? "—" : `${u.post}%`}</span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <Chip tone={u.skillsDone > 0 ? "success" : "white"}>
                    <LifeBuoy size={11} /> أنشطة علاجية: {u.skillsDone}
                  </Chip>
                  <Chip tone={u.projects > 0 ? "info" : "white"}>
                    <Rocket size={11} /> أعمال إثرائية: {u.projects}
                  </Chip>
                  {u.projectScore !== null && (
                    <Chip tone="plum">
                      <Trophy size={11} /> تقييم المعلمة: {u.projectScore}/100
                    </Chip>
                  )}
                  {u.improvement !== null && u.improvement > 0 && (
                    <Chip tone="success">
                      <TrendingUp size={11} /> {signed(u.improvement)}
                    </Chip>
                  )}
                </div>
                {u.focus.length > 0 && (
                  <p className="mt-2.5 text-[12px] leading-6 text-amber-900">
                    <b>تحتاج متابعة في: </b>
                    {u.focus.join("، ")}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-mauve">آخر نشاط: {formatDateTime(u.lastActivity)}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="avoid-break grid gap-4 md:grid-cols-2">
        <div className="clay-panel p-5">
          <p className="mb-3 flex items-center gap-2 font-display text-base font-bold text-deep">
            <Award size={17} className="text-emerald-600" /> نقاط قوة ومهارات أتقنتها
          </p>
          {o.strengths.length ? (
            <ul className="space-y-2">
              {o.strengths.map((s) => (
                <li key={s} className="flex items-start gap-2 text-sm leading-7 text-deep">
                  <CheckCircle2 size={15} className="mt-1 shrink-0 text-emerald-600" /> {s}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-mauve">لم تُرصد مهارات متقنة بعد في الاختبارات البعدية — ستظهر هنا تباعاً.</p>
          )}
        </div>
        <div className="clay-panel p-5">
          <p className="mb-3 flex items-center gap-2 font-display text-base font-bold text-deep">
            <Lightbulb size={17} className="text-amber-500" /> مهارات تحتاج دعماً أسرياً
          </p>
          {o.needs.length ? (
            <ul className="space-y-2">
              {o.needs.map((s) => (
                <li key={s} className="flex items-start gap-2 text-sm leading-7 text-deep">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-[3px] bg-amber-400" /> {s}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-mauve">لا توجد فجوات ملحوظة في القياس القبلي حتى الآن.</p>
          )}
          <p className="mt-3 rounded-xl bg-lilac-100/70 p-3 text-[12px] leading-6 text-plum">
            اقتراح لطيف: خصّصي 15 دقيقة يومياً لمراجعة مهارة واحدة مع ابنتكِ، وامدحي جهدها ومحاولتها قبل النتيجة — دعمكِ يصنع أثراً كبيراً.
          </p>
        </div>
      </section>

      {report.projects.length > 0 && (
        <section className="avoid-break">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-deep">
            <ClayIcon icon={Rocket} size="xs" /> أعمالها الإثرائية المقدَّمة
          </h2>
          <div className="space-y-3">
            {report.projects.slice(0, 8).map((p, i) => (
              <div key={i} className="clay-panel flex flex-wrap items-start gap-3 p-4">
                <Chip tone="plum">{p.workType ?? "عمل إثرائي"}</Chip>
                <div className="min-w-[220px] flex-1">
                  <p className="font-bold text-deep">{p.skillTitle ?? p.unitTitle}</p>
                  <p className="text-xs text-mauve">{p.unitTitle} • {formatDateTime(p.at)}</p>
                </div>
                {p.teacherScore !== null ? (
                  <Chip tone="success">تقييم المعلمة: {p.teacherScore}/100</Chip>
                ) : (
                  <Chip tone="info">بانتظار تقييم المعلمة</Chip>
                )}
                {p.workLink && (
                  <a href={p.workLink} target="_blank" rel="noopener noreferrer" className="clay-btn-soft clay-btn-sm">
                    <ExternalLink size={14} /> فتح العمل
                  </a>
                )}
                {p.teacherNote && (
                  <p className="w-full rounded-xl bg-lilac-100/70 p-3 text-sm leading-7 text-plum">
                    <b>ملاحظة المعلمة: </b>
                    {p.teacherNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {report.activities.length > 0 && (
        <section className="avoid-break">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-deep">
            <ClayIcon icon={Sparkles} size="xs" tone="mauve" /> آخر الأنشطة
          </h2>
          <ol className="relative space-y-3 border-r-2 border-lilac pr-5">
            {report.activities.map((ac, i) => (
              <li key={i} className="relative">
                <span className="absolute -right-[27px] top-1.5 h-3 w-3 rounded-full bg-mauve ring-4 ring-white" />
                <p className="text-sm font-bold text-deep">{ac.text}</p>
                <p className="text-[11px] text-mauve">{formatDateTime(ac.at)}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="avoid-break flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-lilac-100/70 p-4 text-sm text-plum">
        <p>للاستفسار أو متابعة الخطة: يرجى التواصل مع معلمة المادة عبر المرشدة الطلابية.</p>
        <span className="text-xs text-mauve">منصة أثر — الثانوية الثامنة عشرة</span>
      </footer>
    </article>
  );
}


