"use client";

import Image from "next/image";
import { useMemo, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { LucideIcon } from "lucide-react";
import { Activity, AlertTriangle, Award, CheckCircle2, ClipboardList, Medal, TrendingUp, Users } from "lucide-react";
import { computeAnalytics, type Analytics, type SkillNeed } from "@/lib/analytics";
import { PATH_LABELS, cn, signed, type ResponseRecord, type Unit } from "@/lib/shared";
import { Chip, ClayIcon, EmptyState, ProgressBar } from "../ui";

const tooltipStyle = {
  direction: "rtl" as const,
  borderRadius: 14,
  border: "1px solid #e7dff1",
  boxShadow: "0 12px 30px -12px rgba(79,56,65,.35)",
  fontFamily: "inherit",
  fontSize: 13,
};

/* ------------------------------ رسوم قابلة لإعادة الاستخدام ------------------------------ */

function ChartFrame({ height, fixedWidth, children }: { height: number; fixedWidth?: number; children: ReactNode }) {
  if (fixedWidth) return <div dir="ltr">{children}</div>;
  return (
    <div dir="ltr" style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  );
}

export function PrePostChart({
  data,
  height = 280,
  fixedWidth,
}: {
  data: { name: string; title: string; pre: number; post: number }[];
  height?: number;
  fixedWidth?: number;
}) {
  return (
    <ChartFrame height={height} fixedWidth={fixedWidth}>
      <BarChart width={fixedWidth} height={fixedWidth ? height : undefined} data={data} margin={{ top: 10, right: 6, left: 6, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eee7f5" vertical={false} />
        <XAxis dataKey="name" reversed tick={{ fill: "#8c6d88", fontSize: 12, fontWeight: 700 }} axisLine={false} tickLine={false} />
        <YAxis
          orientation="right"
          domain={[0, 100]}
          tick={{ fill: "#957f89", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          width={44}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: "rgba(207,195,228,.25)" }}
          labelFormatter={(label, payload) => payload?.[0]?.payload?.title ?? label}
          formatter={(v, name) => [`${v}%`, name]}
        />
        <Legend wrapperStyle={{ fontSize: 13, fontWeight: 700 }} />
        <Bar dataKey="pre" name="الاختبار القبلي" fill="#cfc3e4" radius={[10, 10, 4, 4]} maxBarSize={40} isAnimationActive={!fixedWidth} />
        <Bar dataKey="post" name="الاختبار البعدي" fill="#8c6d88" radius={[10, 10, 4, 4]} maxBarSize={40} isAnimationActive={!fixedWidth} />
      </BarChart>
    </ChartFrame>
  );
}

export function SkillNeedsChart({ needs, threshold, fixedWidth }: { needs: SkillNeed[]; threshold: number; fixedWidth?: number }) {
  const data = needs.slice(0, 8).map((s) => ({
    name: s.title.length > 28 ? `${s.title.slice(0, 27)}…` : s.title,
    full: `${s.title} — ${s.unitTitle}`,
    mastery: s.mastery,
  }));
  const height = Math.max(200, data.length * 46);
  return (
    <ChartFrame height={height} fixedWidth={fixedWidth}>
      <BarChart width={fixedWidth} height={fixedWidth ? height : undefined} data={data} layout="vertical" margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eee7f5" horizontal={false} />
        <XAxis type="number" domain={[0, 100]} reversed tickFormatter={(v) => `${v}%`} tick={{ fill: "#957f89", fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="name" orientation="right" width={200} tick={{ fill: "#765a73", fontSize: 12, fontWeight: 700 }} axisLine={false} tickLine={false} />
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: "rgba(207,195,228,.25)" }}
          labelFormatter={(label, payload) => payload?.[0]?.payload?.full ?? label}
          formatter={(v) => [`${v}%`, "نسبة الإتقان القبلي"]}
        />
        <Bar dataKey="mastery" radius={[10, 0, 0, 10]} maxBarSize={24} isAnimationActive={!fixedWidth}>
          {data.map((d) => (
            <Cell key={d.full} fill={d.mastery < threshold / 2 ? "#765a73" : d.mastery < threshold ? "#a98ca5" : "#ddd0e6"} />
          ))}
        </Bar>
      </BarChart>
    </ChartFrame>
  );
}

export function PathDonut({ a, size = 240 }: { a: Analytics; size?: number }) {
  const data = [
    { name: "المسار العلاجي", value: a.pathDist.remedial, color: "#d2b4ca" },
    { name: "المسار الإثرائي", value: a.pathDist.enrichment, color: "#8c6d88" },
    { name: "لم تختر بعد", value: a.pathDist.undecided, color: "#e5dcf1" },
  ];
  const total = data.reduce((s, d) => s + d.value, 0);
  const shown = data.filter((d) => d.value > 0);
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <div dir="ltr" className="relative" style={{ width: size, height: size }}>
        <PieChart width={size} height={size}>
          <Pie data={shown} dataKey="value" nameKey="name" innerRadius={size * 0.3} outerRadius={size * 0.46} paddingAngle={3} stroke="#fff" strokeWidth={3}>
            {shown.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
        </PieChart>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="font-display text-3xl font-semibold text-deep">{total}</p>
            <p className="text-xs font-bold text-mauve">رحلة تعلم</p>
          </div>
        </div>
      </div>
      <ul className="space-y-2.5">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-3 text-sm">
            <span className="h-3.5 w-3.5 rounded-md" style={{ background: d.color }} />
            <span className="w-28 font-bold text-deep">{d.name}</span>
            <span className="font-extrabold text-plum">{d.value}</span>
            <span className="text-xs text-mauve">({total ? Math.round((d.value / total) * 100) : 0}%)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --------------------------------- اللوحة --------------------------------- */

function ChartCard({ title, subtitle, children, className }: { title: string; subtitle?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("clay-card p-5 sm:p-6", className)}>
      <h3 className="font-display text-lg font-semibold text-deep">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs font-medium text-mauve">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Kpi({ icon, label, value, hint, tone }: { icon: LucideIcon; label: string; value: ReactNode; hint?: string; tone?: "plum" | "mauve" | "lilac" }) {
  return (
    <div className="clay-card flex items-center gap-4 p-5">
      <ClayIcon icon={icon} tone={tone ?? "plum"} />
      <div className="min-w-0">
        <p className="text-xs font-bold text-mauve">{label}</p>
        <p className="font-display text-2xl font-semibold text-deep">{value}</p>
        {hint && <p className="truncate text-[11px] font-medium text-plum/65">{hint}</p>}
      </div>
    </div>
  );
}

export function AnalyticsPanel({ rows, units, threshold }: { rows: ResponseRecord[]; units: Unit[]; threshold: number }) {
  const a = useMemo(() => computeAnalytics(rows, units), [rows, units]);

  if (!rows.length) {
    return (
      <EmptyState
        icon={Activity}
        title="لا توجد بيانات مطابقة بعد"
        text="ستظهر مؤشرات نواتج التعلم ولوحات التحليل هنا فور بدء الطالبات بالاختبارات القبلية والأنشطة، أو بعد تعديل الفلاتر."
      />
    );
  }

  const unitData = a.unitStats.map((u) => ({ name: u.label, title: u.title, pre: u.avgPre ?? 0, post: u.avgPost ?? 0 }));
  const sectionData = a.sectionStats.map((s) => ({ name: s.section, title: s.section, pre: s.avgPre ?? 0, post: s.avgPost ?? 0 }));
  const top = a.journeys
    .filter((j) => j.improvement !== null)
    .sort((x, y) => (y.improvement ?? 0) - (x.improvement ?? 0))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Kpi icon={Users} label="عدد الطالبات" value={a.studentsCount} hint={`${a.journeysCount} رحلة تعلم في الوحدات`} />
        <Kpi icon={ClipboardList} label="الاستجابات المستلمة" value={a.responsesCount} hint={`${a.projectsCount} عملاً إثرائياً مقدّماً`} tone="mauve" />
        <Kpi icon={CheckCircle2} label="نسبة الإنجاز" value={`${a.completionRate}%`} hint={`${a.completedJourneys} رحلة مكتملة بالاختبار البعدي`} />
        <Kpi
          icon={TrendingUp}
          label="متوسط التحسن"
          value={a.avgImprovement === null ? "—" : `${signed(a.avgImprovement)} نقطة`}
          hint={a.relativeGain === null ? "بانتظار الاختبارات البعدية" : `نسبة التحسن ${a.relativeGain}%`}
          tone="mauve"
        />
        <Kpi icon={Award} label="الطالبات المتحسّنات" value={a.improvedRate === null ? "—" : `${a.improvedRate}%`} hint={`من ${a.measuredCount} قياس قبلي/بعدي`} />
        <Kpi icon={AlertTriangle} label="أعمال بانتظار التقييم" value={a.pendingReview} hint="من الأعمال الإثرائية المقدّمة" tone="mauve" />
      </div>

      {/* مؤشر قياس أثر التحسين */}
      <div className="clay-card relative overflow-hidden p-6 sm:p-8">
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_1.5fr_200px]">
          <div>
            <Chip tone="plum">مؤشر قياس أثر التحسين</Chip>
            <h3 className="mt-3 font-display text-2xl font-semibold text-deep">قبل التطبيق وبعده</h3>
            <p className="mt-1 text-sm leading-7 text-plum/75">
              متوسط درجات الطالبات في الاختبار القبلي مقارنة بالبعدي للرحلات المكتملة ({a.measuredCount} قياس).
            </p>
          </div>
          <div className="space-y-4">
            {[
              { label: "قبل التطبيق (القبلي)", v: a.avgPre, tone: "lilac" as const },
              { label: "بعد التطبيق (البعدي)", v: a.avgPost, tone: "plum" as const },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1.5 flex justify-between text-sm font-bold">
                  <span className="text-plum">{row.label}</span>
                  <span className="text-deep">{row.v === null ? "—" : `${row.v}%`}</span>
                </div>
                <ProgressBar value={row.v ?? 0} tone={row.tone} className="h-4" />
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Chip tone={(a.avgImprovement ?? 0) > 0 ? "success" : "lilac"}>مقدار التحسن: {a.avgImprovement === null ? "—" : signed(a.avgImprovement)}</Chip>
              <Chip tone="info">نسبة التحسن: {a.relativeGain === null ? "—" : `${a.relativeGain}%`}</Chip>
              <Chip tone="lilac">تحسّنت {a.improvedRate ?? 0}% من الطالبات</Chip>
            </div>
          </div>
          <div className="relative mx-auto hidden aspect-square w-full max-w-[200px] lg:block">
            <Image src="/images/impact.jpg" alt="" fill sizes="200px" className="object-contain mix-blend-multiply soft-edge" />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
        <ChartCard title="توزيع الطالبات بين المسار العلاجي والإثرائي" subtitle="حسب رحلات التعلم في الوحدات">
          <PathDonut a={a} />
        </ChartCard>
        <ChartCard title="متوسط القبلي والبعدي لكل وحدة" subtitle="مقارنة أثر الخطط العلاجية والإثرائية حسب الوحدة">
          {unitData.some((u) => u.pre || u.post) ? (
            <PrePostChart data={unitData} />
          ) : (
            <p className="py-16 text-center text-sm text-mauve">ستظهر المقارنة بعد إكمال الطالبات للاختبارات البعدية.</p>
          )}
        </ChartCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <ChartCard title="أكثر المهارات احتياجاً للدعم" subtitle={`نسبة الإتقان في الاختبار القبلي (حد الإتقان ${threshold}%) — الأدنى أولاً`}>
          {a.skillNeeds.length ? (
            <>
              <SkillNeedsChart needs={a.skillNeeds} threshold={threshold} />
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <Chip tone="plum">أقل من {Math.round(threshold / 2)}%: دعم عاجل</Chip>
                <Chip tone="mauve">أقل من {threshold}%: يحتاج دعماً</Chip>
                <Chip tone="lilac">{threshold}% فأكثر: متقنة</Chip>
              </div>
            </>
          ) : (
            <p className="py-16 text-center text-sm text-mauve">لا توجد اختبارات قبلية بعد.</p>
          )}
        </ChartCard>
        <ChartCard title="نسب الإنجاز حسب الوحدة" subtitle="الرحلات المكتملة بالاختبار البعدي">
          <div className="space-y-4">
            {a.unitStats.map((u) => (
              <div key={u.unitId}>
                <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-bold text-deep" title={u.title}>
                    {u.label}: {u.title}
                  </span>
                  <span className="shrink-0 font-extrabold text-plum">{u.completion}%</span>
                </div>
                <ProgressBar value={u.completion} />
                <p className="mt-1 text-[11px] font-medium text-mauve">
                  {u.journeys} رحلة • علاجي {u.remedial} • إثرائي {u.enrichment} • مكتملة {u.completed}
                </p>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <ChartCard title="مقارنة الشعب: القبلي والبعدي" subtitle="متوسط الدرجات لكل شعبة">
          {sectionData.some((s) => s.pre || s.post) ? (
            <PrePostChart data={sectionData} height={260} />
          ) : (
            <p className="py-16 text-center text-sm text-mauve">لا توجد قياسات مكتملة بعد.</p>
          )}
        </ChartCard>
        <ChartCard title="أبرز قصص التحسّن 🌟" subtitle="أعلى فرق بين القبلي والبعدي">
          {top.length ? (
            <ol className="space-y-2.5">
              {top.map((j, i) => (
                <li key={j.journeyId} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-lilac/60">
                  <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl font-extrabold", i < 3 ? "clay-icon" : "bg-lilac-100 text-plum")}>
                    {i < 3 ? <Medal size={16} className="relative z-10" /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-deep">{j.studentName}</p>
                    <p className="truncate text-[11px] text-mauve">
                      {j.section} • {j.unitTitle}
                      {j.path ? ` • ${PATH_LABELS[j.path]}` : ""}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-plum">
                    {j.pre}% ← {j.post}%
                  </span>
                  <Chip tone={(j.improvement ?? 0) > 0 ? "success" : "lilac"}>{signed(j.improvement ?? 0)}</Chip>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-16 text-center text-sm text-mauve">ستظهر هنا بعد إكمال الاختبارات البعدية.</p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-3 text-center">
            <div className="clay-inset p-3">
              <p className="text-[11px] font-bold text-mauve">متوسط الاختبارات العلاجية</p>
              <p className="font-display text-xl font-semibold text-deep">{a.avgRemedialScore === null ? "—" : `${a.avgRemedialScore}%`}</p>
            </div>
            <div className="clay-inset p-3">
              <p className="text-[11px] font-bold text-mauve">متوسط تقييم الأعمال الإثرائية</p>
              <p className="font-display text-xl font-semibold text-deep">{a.avgProjectScore === null ? "—" : `${a.avgProjectScore}%`}</p>
            </div>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
