"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { ArrowRight, Download, Printer } from "lucide-react";
import { applyFilters, buildRecommendations, computeAnalytics, downloadCSV, type Filters } from "@/lib/analytics";
import {
  DEVELOPER_CREDIT,
  GRADE_NAME,
  PATH_LABELS,
  SCHOOL_NAME,
  STATUS_LABELS,
  SUBJECT_NAME,
  formatLongDate,
  signed,
} from "@/lib/shared";
import { CraftBadge, Logo } from "../brand";
import { AdminLoading, GuestLogin, useAdminData } from "./teacher-app";
import { PathDonut, PrePostChart, SkillNeedsChart } from "./analytics-panel";

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="avoid-break mt-8">
      <h2 className="mb-3 flex items-center gap-3 font-display text-lg font-semibold text-deep">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-orchid text-sm text-blush">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function T({ head, rows, empty = "لا توجد بيانات" }: { head: string[]; rows: ReactNode[][]; empty?: string }) {
  return (
    <table className="w-full border-collapse text-[12.5px]">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} className="border border-lilac-300 bg-lilac-100 px-2 py-1.5 text-right font-extrabold text-plum">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length ? (
          rows.map((r, i) => (
            <tr key={i} className="avoid-break">
              {r.map((c, k) => (
                <td key={k} className="border border-lilac-200 px-2 py-1.5 align-top text-deep">
                  {c}
                </td>
              ))}
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={head.length} className="border border-lilac-200 px-2 py-3 text-center text-mauve">
              {empty}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

export function ReportView({ initial }: { initial: Filters }) {
  const { auth, data, load, error } = useAdminData();
  const rows = useMemo(() => (data ? applyFilters(data.responses, initial) : []), [data, initial]);
  const a = useMemo(() => (data ? computeAnalytics(rows, data.units) : null), [rows, data]);

  if (auth === "guest") return <GuestLogin onSuccess={() => void load()} />;
  if (!data || !a) return <AdminLoading error={error} retry={() => void load()} />;

  const threshold = data.settings.threshold;
  const recs = buildRecommendations(a, threshold);
  const now = new Date();
  const unitName = initial.unitId ? (data.units.find((u) => u.id === initial.unitId)?.title ?? "—") : "جميع الوحدات";
  const scope = [unitName, initial.section || "جميع الشعب", initial.path ? `المسار ${PATH_LABELS[initial.path]}` : "جميع المسارات"].join(" • ");
  const projects = rows.filter((r) => r.stage === "project");
  const unitChart = a.unitStats.map((u) => ({ name: u.label, title: u.title, pre: u.avgPre ?? 0, post: u.avgPost ?? 0 }));
  const kpis: [string, string][] = [
    ["عدد الطالبات", String(a.studentsCount)],
    ["رحلات التعلم", String(a.journeysCount)],
    ["نسبة الإنجاز", `${a.completionRate}%`],
    ["متوسط القبلي ← البعدي", a.avgPre === null ? "—" : `${a.avgPre}% ← ${a.avgPost}%`],
    ["متوسط التحسن", a.avgImprovement === null ? "—" : `${signed(a.avgImprovement)} (${a.relativeGain ?? 0}%)`],
    ["الطالبات المتحسّنات", a.improvedRate === null ? "—" : `${a.improvedRate}%`],
  ];

  return (
    <div className="mx-auto max-w-[880px] px-4 py-8 print:max-w-none print:px-0 print:py-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/teacher" className="clay-btn-soft clay-btn-sm">
          <ArrowRight size={15} /> العودة إلى لوحة التحكم
        </Link>
        <div className="flex gap-2">
          <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => downloadCSV(rows, "athar-evidence-report.csv")}>
            <Download size={15} /> تصدير CSV
          </button>
          <button type="button" className="clay-btn clay-btn-sm" onClick={() => window.print()}>
            <Printer size={15} /> طباعة / حفظ PDF
          </button>
        </div>
      </div>

      <article className="rounded-[1.75rem] bg-white p-8 shadow-[0_24px_60px_-30px_rgba(79,56,65,0.45)] ring-1 ring-lilac/60 print:rounded-none print:p-0 print:shadow-none print:ring-0">
        <header className="flex items-start justify-between gap-4 border-b-2 border-orchid pb-5">
          <div className="text-sm leading-7 text-plum">
            <p className="font-display text-lg font-semibold text-deep">{SCHOOL_NAME}</p>
            <p>المادة: {SUBJECT_NAME}</p>
            <p>الصف: {GRADE_NAME}</p>
          </div>
          <Logo size="sm" />
          <div className="text-left text-sm leading-7 text-plum">
            <p>{formatLongDate(now, "islamic-umalqura")}</p>
            <p>{formatLongDate(now, "gregory")}</p>
            <p>المعلمة: {data.settings.teacherName}</p>
          </div>
        </header>

        <div className="mt-6 rounded-2xl bg-[linear-gradient(135deg,#a98ca5,#8c6d88_40%,#765a73)] px-6 py-5 text-center text-blush">
          <h1 className="font-display text-2xl font-semibold leading-snug">تقرير شواهد نواتج التعلم والخطط العلاجية والإثرائية وقياس الأثر</h1>
          <p className="mt-1 text-sm text-lilac">نطاق التقرير: {scope}</p>
        </div>

        <Section n={1} title="ملخص المؤشرات">
          <div className="grid grid-cols-3 gap-3">
            {kpis.map(([k, v]) => (
              <div key={k} className="rounded-xl border border-lilac-300 bg-lilac-50 p-3 text-center">
                <p className="text-[11px] font-bold text-mauve">{k}</p>
                <p className="mt-0.5 font-display text-lg font-semibold text-deep">{v}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section n={2} title="تحليل نواتج التعلم — المهارات الأكثر احتياجاً للدعم">
          <T
            head={["#", "المهارة", "الوحدة", "نسبة الإتقان القبلي", "عدد الطالبات", "تحتاج متابعة", "التصنيف"]}
            rows={a.skillNeeds.slice(0, 12).map((s, i) => [
              i + 1,
              s.title,
              s.unitTitle,
              `${s.mastery}%`,
              s.assessed,
              s.needSupport,
              s.mastery < threshold / 2 ? "دعم عاجل" : s.mastery < threshold ? "يحتاج دعماً" : "متقنة",
            ])}
            empty="لا توجد اختبارات قبلية ضمن نطاق التقرير"
          />
          {a.skillNeeds.length > 0 && (
            <div className="mt-4 flex justify-center">
              <SkillNeedsChart needs={a.skillNeeds} threshold={threshold} fixedWidth={680} />
            </div>
          )}
        </Section>

        <Section n={3} title="الخطط العلاجية والإثرائية">
          <div className="mb-4 flex justify-center">
            <PathDonut a={a} size={200} />
          </div>
          <T
            head={["الوحدة", "رحلات التعلم", "المسار العلاجي", "المسار الإثرائي", "أكملن البعدي", "نسبة الإنجاز"]}
            rows={a.unitStats.map((u) => [u.title, u.journeys, u.remedial, u.enrichment, u.completed, `${u.completion}%`])}
          />
        </Section>

        <Section n={4} title="قياس أثر التحسين قبل التطبيق وبعده">
          <p className="mb-3 text-sm leading-7 text-deep">
            {a.measuredCount
              ? `بلغ متوسط الطالبات في الاختبار القبلي ${a.avgPre}% وارتفع في الاختبار البعدي إلى ${a.avgPost}%، بمقدار تحسن ${signed(a.avgImprovement ?? 0)} درجة مئوية ونسبة تحسن ${a.relativeGain ?? 0}%، وقد تحسّن أداء ${a.improvedRate ?? 0}% من الطالبات (${a.measuredCount} قياس قبلي/بعدي).`
              : "لا توجد قياسات قبلية/بعدية مكتملة ضمن نطاق التقرير حتى الآن."}
          </p>
          <T
            head={["الوحدة", "متوسط القبلي", "متوسط البعدي", "مقدار التحسن", "نسبة المتحسّنات"]}
            rows={a.unitStats.map((u) => [
              u.title,
              u.avgPre === null ? "—" : `${u.avgPre}%`,
              u.avgPost === null ? "—" : `${u.avgPost}%`,
              u.improvement === null ? "—" : signed(u.improvement),
              u.improvedRate === null ? "—" : `${u.improvedRate}%`,
            ])}
          />
          {unitChart.some((u) => u.pre || u.post) && (
            <div className="mt-4 flex justify-center">
              <PrePostChart data={unitChart} height={250} fixedWidth={680} />
            </div>
          )}
          {a.sectionStats.length > 0 && (
            <div className="mt-4">
              <T
                head={["الشعبة", "عدد الطالبات", "متوسط القبلي", "متوسط البعدي", "مقدار التحسن"]}
                rows={a.sectionStats.map((s) => [
                  s.section,
                  s.students,
                  s.avgPre === null ? "—" : `${s.avgPre}%`,
                  s.avgPost === null ? "—" : `${s.avgPost}%`,
                  s.improvement === null ? "—" : signed(s.improvement),
                ])}
              />
            </div>
          )}
        </Section>

        <Section n={5} title="شواهد من أعمال الطالبات الإثرائية">
          <T
            head={["الطالبة", "الشعبة", "الوحدة", "المهارة", "نوع العمل", "رابط/وصف العمل", "التقييم"]}
            rows={projects.slice(0, 40).map((p) => [
              p.studentName,
              p.section,
              p.unitTitle,
              p.skillTitle ?? "—",
              p.workType ?? "—",
              p.workLink ? (
                <a href={p.workLink} target="_blank" rel="noopener noreferrer" dir="ltr" className="break-all text-plum underline">
                  {p.workLink}
                </a>
              ) : (
                <span className="line-clamp-2">{p.workDescription ?? "—"}</span>
              ),
              p.teacherScore !== null ? `${p.teacherScore}/100` : `${STATUS_LABELS[p.status]}${p.percent !== null ? ` (ذاتي ${p.percent}%)` : ""}`,
            ])}
            empty="لا توجد أعمال إثرائية ضمن نطاق التقرير"
          />
        </Section>

        <Section n={6} title="سجل رحلات التعلم للطالبات">
          <T
            head={["الطالبة", "الشعبة", "الوحدة", "المسار", "القبلي", "البعدي", "التحسن"]}
            rows={a.journeys.slice(0, 120).map((j) => [
              j.studentName,
              j.section,
              j.unitTitle,
              j.path ? PATH_LABELS[j.path] : "لم يُحدَّد",
              j.pre === null ? "—" : `${j.pre}%`,
              j.post === null ? "—" : `${j.post}%`,
              j.improvement === null ? "—" : signed(j.improvement),
            ])}
          />
        </Section>

        <Section n={7} title="التوصيات والإجراءات المقترحة">
          <ol className="list-decimal space-y-2 pr-5 text-sm leading-7 text-deep">
            {recs.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ol>
        </Section>

        <div className="avoid-break mt-12 grid grid-cols-3 gap-6 text-center text-sm text-deep">
          {[
            ["معلمة المادة", data.settings.teacherName],
            ["المشرفة التربوية", ""],
            ["مديرة المدرسة", ""],
          ].map(([role, name]) => (
            <div key={role} className="space-y-3">
              <p className="font-bold text-plum">{role}</p>
              <p className="min-h-[1.5rem]">{name}</p>
              <p className="text-mauve">التوقيع: ....................</p>
            </div>
          ))}
        </div>

        <footer className="mt-10 flex items-center justify-center gap-2 border-t border-lilac/60 pt-4 text-xs text-mauve">
          <CraftBadge size={22} />
          أُعدّ هذا التقرير آلياً عبر منصة أثر — {DEVELOPER_CREDIT}
        </footer>
      </article>
    </div>
  );
}
