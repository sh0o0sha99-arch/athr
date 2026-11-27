import {
  PATH_LABELS,
  SHEET_LABELS,
  STAGE_LABELS,
  STATUS_LABELS,
  answersToText,
  formatDateTime,
  normalizeName,
  pct,
  safeCell,
  type PathKind,
  type ResponseRecord,
  type Unit,
} from "./shared";

/* ========================= تحليل نواتج التعلم وقياس الأثر ========================= */

export type Filters = { unitId: string; section: string; path: "" | PathKind; q: string };
export const EMPTY_FILTERS: Filters = { unitId: "", section: "", path: "", q: "" };

export type JourneySummary = {
  journeyId: string;
  studentName: string;
  section: string;
  unitId: string;
  unitTitle: string;
  path: PathKind | null;
  recommended: PathKind | null;
  pre: number | null;
  post: number | null;
  improvement: number | null;
  skillsDone: number;
  skillsNeedSupport: number;
  projects: number;
  lastAt: string;
};

export type SkillNeed = {
  skillId: string;
  title: string;
  unitTitle: string;
  mastery: number;
  assessed: number;
  needSupport: number;
  remedialAttempts: number;
};

export type UnitStat = {
  unitId: string;
  label: string;
  title: string;
  journeys: number;
  remedial: number;
  enrichment: number;
  completed: number;
  completion: number;
  avgPre: number | null;
  avgPost: number | null;
  improvement: number | null;
  improvedRate: number | null;
};

export type SectionStat = {
  section: string;
  students: number;
  journeys: number;
  avgPre: number | null;
  avgPost: number | null;
  improvement: number | null;
};

export type Analytics = {
  studentsCount: number;
  responsesCount: number;
  journeysCount: number;
  completedJourneys: number;
  completionRate: number;
  measuredCount: number;
  avgPre: number | null;
  avgPost: number | null;
  avgImprovement: number | null;
  improvedRate: number | null;
  relativeGain: number | null;
  pathDist: { remedial: number; enrichment: number; undecided: number };
  skillNeeds: SkillNeed[];
  unitStats: UnitStat[];
  sectionStats: SectionStat[];
  projectsCount: number;
  pendingReview: number;
  avgRemedialScore: number | null;
  avgProjectScore: number | null;
  journeys: JourneySummary[];
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round = (v: number | null) => (v === null ? null : Math.round(v));

export function journeyPaths(rows: ResponseRecord[]): Map<string, PathKind> {
  const map = new Map<string, PathKind>();
  const sorted = [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const r of sorted) if (r.path === "remedial" || r.path === "enrichment") map.set(r.journeyId, r.path);
  return map;
}

export function applyFilters(rows: ResponseRecord[], f: Filters): ResponseRecord[] {
  const jp = f.path ? journeyPaths(rows) : null;
  const q = normalizeName(f.q).toLowerCase();
  return rows.filter((r) => {
    if (f.unitId && r.unitId !== f.unitId) return false;
    if (f.section && r.section !== f.section) return false;
    if (f.path && jp && jp.get(r.journeyId) !== f.path) return false;
    if (q && !`${r.studentName} ${r.skillTitle ?? ""} ${r.unitTitle}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function buildJourneys(rows: ResponseRecord[]): JourneySummary[] {
  const groups = new Map<string, ResponseRecord[]>();
  for (const r of rows) {
    const g = groups.get(r.journeyId) ?? [];
    g.push(r);
    groups.set(r.journeyId, g);
  }
  const out: JourneySummary[] = [];
  for (const [journeyId, list] of groups) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const first = list[0];
    const last = list[list.length - 1];
    let pre: number | null = null;
    let post: number | null = null;
    let path: PathKind | null = null;
    let recommended: PathKind | null = null;
    const skillStatus = new Map<string, string>();
    const projects = new Set<string>();
    for (const r of list) {
      if (r.stage === "pre" && r.percent !== null) {
        pre = r.percent;
        recommended = r.recommendedPath ?? recommended;
      }
      if (r.stage === "post" && r.percent !== null) {
        post = r.percent;
        if (pre === null && r.prePercent !== null) pre = r.prePercent;
      }
      if (r.path === "remedial" || r.path === "enrichment") path = r.path;
      if (r.stage === "skill" && r.skillId) skillStatus.set(r.skillId, r.status);
      if (r.stage === "project" && r.skillId) projects.add(r.skillId);
    }
    const statuses = [...skillStatus.values()];
    out.push({
      journeyId,
      studentName: first.studentName,
      section: first.section,
      unitId: first.unitId,
      unitTitle: first.unitTitle,
      path,
      recommended,
      pre,
      post,
      improvement: pre !== null && post !== null ? post - pre : null,
      skillsDone: statuses.filter((s) => s === "completed").length,
      skillsNeedSupport: statuses.filter((s) => s === "needs_support").length,
      projects: projects.size,
      lastAt: last.createdAt,
    });
  }
  return out.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

export function computeAnalytics(rows: ResponseRecord[], units: Unit[]): Analytics {
  const journeys = buildJourneys(rows);
  const students = new Set(rows.map((r) => `${normalizeName(r.studentName)}|${r.section}`));
  const measured = journeys.filter((j) => j.pre !== null && j.post !== null);
  const completed = journeys.filter((j) => j.post !== null);
  const avgPreRaw = mean(measured.map((j) => j.pre as number));
  const avgPostRaw = mean(measured.map((j) => j.post as number));

  const pathDist = { remedial: 0, enrichment: 0, undecided: 0 };
  for (const j of journeys) {
    if (j.path === "remedial") pathDist.remedial++;
    else if (j.path === "enrichment") pathDist.enrichment++;
    else pathDist.undecided++;
  }

  /* ---- المهارات الأكثر احتياجاً للدعم (من تحليل الاختبار القبلي) ---- */
  type Agg = { title: string; unitTitle: string; correct: number; total: number; assessed: number; support: number; attempts: number };
  const agg = new Map<string, Agg>();
  const getAgg = (id: string, title: string, unitTitle: string) => {
    let a = agg.get(id);
    if (!a) {
      a = { title, unitTitle, correct: 0, total: 0, assessed: 0, support: 0, attempts: 0 };
      agg.set(id, a);
    }
    return a;
  };
  for (const r of rows) {
    if (r.stage === "pre" && r.breakdown) {
      for (const b of r.breakdown) {
        if (!b.skillId || b.total <= 0) continue;
        const a = getAgg(b.skillId, b.title, r.unitTitle);
        a.correct += b.correct;
        a.total += b.total;
        a.assessed += 1;
      }
    }
    if (r.stage === "skill" && r.skillId) {
      const a = getAgg(r.skillId, r.skillTitle ?? r.skillId, r.unitTitle);
      a.attempts += 1;
      if (r.status === "needs_support") a.support += 1;
    }
  }
  const skillNeeds: SkillNeed[] = [...agg.entries()]
    .filter(([, a]) => a.total > 0)
    .map(([skillId, a]) => ({
      skillId,
      title: a.title,
      unitTitle: a.unitTitle,
      mastery: pct(a.correct, a.total),
      assessed: a.assessed,
      needSupport: a.support,
      remedialAttempts: a.attempts,
    }))
    .sort((x, y) => x.mastery - y.mastery || y.needSupport - x.needSupport);

  /* ---- إحصاءات الوحدات ---- */
  const unitIds: string[] = units.map((u) => u.id);
  for (const j of journeys) if (!unitIds.includes(j.unitId)) unitIds.push(j.unitId);
  const unitStats: UnitStat[] = [];
  unitIds.forEach((id, idx) => {
    const js = journeys.filter((j) => j.unitId === id);
    if (!js.length) return;
    const m = js.filter((j) => j.pre !== null && j.post !== null);
    const p = mean(m.map((j) => j.pre as number));
    const q = mean(m.map((j) => j.post as number));
    const done = js.filter((j) => j.post !== null).length;
    const unit = units.find((u) => u.id === id);
    unitStats.push({
      unitId: id,
      label: `الوحدة ${idx + 1}`,
      title: unit?.title ?? js[0].unitTitle,
      journeys: js.length,
      remedial: js.filter((j) => j.path === "remedial").length,
      enrichment: js.filter((j) => j.path === "enrichment").length,
      completed: done,
      completion: pct(done, js.length),
      avgPre: round(p),
      avgPost: round(q),
      improvement: p !== null && q !== null ? Math.round(q - p) : null,
      improvedRate: m.length ? pct(m.filter((j) => (j.post as number) > (j.pre as number)).length, m.length) : null,
    });
  });

  /* ---- إحصاءات الشعب ---- */
  const sections = [...new Set(journeys.map((j) => j.section))].sort((a, b) => a.localeCompare(b, "ar"));
  const sectionStats: SectionStat[] = sections.map((section) => {
    const js = journeys.filter((j) => j.section === section);
    const m = js.filter((j) => j.pre !== null && j.post !== null);
    const p = mean(m.map((j) => j.pre as number));
    const q = mean(m.map((j) => j.post as number));
    return {
      section,
      students: new Set(js.map((j) => normalizeName(j.studentName))).size,
      journeys: js.length,
      avgPre: round(p),
      avgPost: round(q),
      improvement: p !== null && q !== null ? Math.round(q - p) : null,
    };
  });

  const skillRows = rows.filter((r) => r.stage === "skill" && r.percent !== null);
  const projectRows = rows.filter((r) => r.stage === "project");

  return {
    studentsCount: students.size,
    responsesCount: rows.length,
    journeysCount: journeys.length,
    completedJourneys: completed.length,
    completionRate: pct(completed.length, journeys.length),
    measuredCount: measured.length,
    avgPre: round(avgPreRaw),
    avgPost: round(avgPostRaw),
    avgImprovement: avgPreRaw !== null && avgPostRaw !== null ? Math.round(avgPostRaw - avgPreRaw) : null,
    improvedRate: measured.length ? pct(measured.filter((j) => (j.post as number) > (j.pre as number)).length, measured.length) : null,
    relativeGain:
      avgPreRaw !== null && avgPostRaw !== null && avgPreRaw > 0 ? Math.round(((avgPostRaw - avgPreRaw) / avgPreRaw) * 100) : null,
    pathDist,
    skillNeeds,
    unitStats,
    sectionStats,
    projectsCount: projectRows.length,
    pendingReview: projectRows.filter((r) => r.status === "submitted").length,
    avgRemedialScore: round(mean(skillRows.map((r) => r.percent as number))),
    avgProjectScore: round(
      mean(projectRows.map((r) => r.teacherScore ?? r.percent).filter((v): v is number => v !== null)),
    ),
    journeys,
  };
}

export function buildRecommendations(a: Analytics, threshold: number): string[] {
  const recs: string[] = [];
  const weak = a.skillNeeds.filter((s) => s.mastery < threshold).slice(0, 3);
  if (weak.length) {
    recs.push(
      `تكثيف الخطة العلاجية للمهارات الأقل إتقاناً في الاختبار القبلي: ${weak.map((s) => `«${s.title}» (${s.mastery}%)`).join("، ")}، عبر أنشطة تطبيقية قصيرة وتعلّم بالأقران.`,
    );
  }
  if (a.avgImprovement !== null) {
    if (a.avgImprovement > 0) {
      recs.push(
        `ظهر أثر إيجابي للخطط العلاجية والإثرائية بمتوسط تحسن +${a.avgImprovement} درجة مئوية (نسبة تحسن ${a.relativeGain ?? 0}%)، ويوصى بالاستمرار وتعميم الاستراتيجيات الناجحة.`,
      );
    } else {
      recs.push("لم يظهر تحسن ملحوظ في المتوسط العام؛ يوصى بمراجعة الأنشطة العلاجية وتنويع استراتيجيات التدريس وتقديم تغذية راجعة فردية.");
    }
  }
  if (a.journeysCount > 0 && a.completionRate < 70) {
    recs.push(`متابعة الطالبات اللاتي لم يكملن الاختبار البعدي (نسبة الإنجاز الحالية ${a.completionRate}%) لاستكمال قياس الأثر.`);
  }
  if (a.pathDist.remedial > a.pathDist.enrichment) {
    recs.push("ارتفاع نسبة المسار العلاجي يستدعي حصصاً تأسيسية إضافية ومجموعات دعم صغيرة للمهارات الأساسية.");
  } else if (a.pathDist.enrichment > 0) {
    recs.push("توسيع فرص الإثراء للطالبات المتمكنات عبر مسابقات تقنية ومشاريع تطبيقية ومعرض لأعمالهن.");
  }
  if (a.projectsCount > 0) {
    recs.push(
      `توثيق الأعمال الإثرائية المقدّمة (${a.projectsCount} عملاً) ضمن ملف الإنجاز${a.pendingReview ? `، واستكمال تقييم ${a.pendingReview} عملاً بانتظار التقييم` : ""}.`,
    );
  }
  if (!recs.length) recs.push("لا توجد بيانات كافية بعد لاستخلاص توصيات — شجّعي الطالبات على البدء بالاختبار القبلي في كل وحدة.");
  return recs;
}

/* ================================ تصدير CSV ================================ */

export function toCSV(rows: ResponseRecord[]): string {
  const headers = [
    "التاريخ",
    "اسم الطالبة",
    "الشعبة",
    "الوحدة",
    "نوع المسار",
    "المرحلة",
    "المهارة",
    "نوع العمل",
    "رابط العمل",
    "وصف العمل",
    "الإجابات",
    "الدرجة",
    "النسبة %",
    "حالة الإنجاز",
    "القبلي %",
    "البعدي %",
    "مقدار التحسن",
    "درجة المعلمة",
    "ملاحظة المعلمة",
    "حالة Google Sheets",
    "رقم المرجع",
  ];
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : typeof v === "string" ? safeCell(v) : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const data = rows.map((r) => [
    formatDateTime(r.createdAt),
    r.studentName,
    r.section,
    r.unitTitle,
    PATH_LABELS[r.path],
    STAGE_LABELS[r.stage],
    r.skillTitle ?? "",
    r.workType ?? "",
    r.workLink ?? "",
    r.workDescription ?? "",
    answersToText(r.answers),
    r.score !== null && r.maxScore !== null ? `${r.score} من ${r.maxScore}` : "",
    r.percent,
    STATUS_LABELS[r.status],
    r.prePercent,
    r.postPercent,
    r.improvement,
    r.teacherScore,
    r.teacherNote ?? "",
    SHEET_LABELS[r.sheetStatus],
    r.ref,
  ]);
  return "\uFEFF" + [headers, ...data].map((row) => row.map(esc).join(",")).join("\r\n");
}

export function downloadCSV(rows: ResponseRecord[], filename = "athar-digital-report.csv") {
  const blob = new Blob([toCSV(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
