"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  LifeBuoy,
  Lock,
  RefreshCw,
  Rocket,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import {
  PATH_LABELS,
  cn,
  feedbackFor,
  pct,
  relativeGain,
  signed,
  uid,
  unitIcon,
  unitOrdinal,
  type BasicSkill,
  type EnrichSkill,
  type PathKind,
  type PublicSettings,
  type ResponseInput,
  type ResponseStatus,
  type SkillBreakdown,
  type Unit,
} from "@/lib/shared";
import {
  loadJourneys,
  newJourney,
  saveJourney,
  submitResponse,
  useStudent,
  type Journey,
  type Student,
  type SubmitOutcome,
  type TestResult,
} from "@/lib/client";
import {
  Chip,
  ClayIcon,
  Confetti,
  CountUp,
  EmptyState,
  OutcomeLines,
  ProgressBar,
  ScoreRing,
  Spinner,
  SubmitNotice,
  useConfirm,
  type Notice,
} from "../ui";
import { QuizRunner, type QuizQuestion, type QuizResult } from "./quiz";
import { EnrichmentSkillPanel, RemedialSkillPanel, type ProjectData, type RemedialResult } from "./skills";
import { StudentForm } from "./home-sections";

type View = "pre" | "plan" | "post" | "impact";
type SendPartial = Omit<ResponseInput, "ref" | "journeyId" | "studentName" | "section" | "unitId" | "unitTitle">;
type PlanItem = { kind: "basic"; skill: BasicSkill } | { kind: "enrich"; skill: EnrichSkill };

function breakdownFor(unit: Unit, res: QuizResult): SkillBreakdown[] {
  return unit.basicSkills
    .filter((s) => s.diagnostic.length > 0)
    .map((s) => {
      const items = res.items.filter((it) => it.question.skillId === s.id);
      return { skillId: s.id, title: s.title, correct: items.filter((it) => it.correct).length, total: items.length };
    });
}

const toTest = (res: QuizResult, breakdown: SkillBreakdown[]): TestResult => ({
  score: res.correct,
  total: res.total,
  percent: res.percent,
  breakdown,
  answers: res.answers,
  at: new Date().toISOString(),
});

const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

export function UnitJourney({ unit, index, settings }: { unit: Unit; index: number; settings: PublicSettings }) {
  const { student, ready, save } = useStudent();
  const [journey, setJourney] = useState<Journey | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [openSkill, setOpenSkill] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [postOutcome, setPostOutcome] = useState<SubmitOutcome | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [postKey, setPostKey] = useState(0);
  const { confirm, dialog } = useConfirm();
  const threshold = settings.threshold;

  useEffect(() => {
    if (!student) {
      setJourney(null);
      return;
    }
    setJourney(loadJourneys(student)[unit.id] ?? newJourney(unit.id));
    setView(null);
  }, [student, unit.id]);

  const preQuestions = useMemo<QuizQuestion[]>(
    () => unit.basicSkills.flatMap((s) => s.diagnostic.map((q) => ({ ...q, skillId: s.id, skillTitle: s.title }))),
    [unit],
  );
  const hasPre = preQuestions.length > 0;
  const header = <UnitHeader unit={unit} index={index} />;

  if (!ready) {
    return (
      <Shell>
        {header}
        <div className="clay-card h-64 animate-pulse" />
      </Shell>
    );
  }

  if (!student) {
    return (
      <Shell>
        {header}
        <div className="clay-card p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-deep">عرّفينا بنفسكِ لنبدأ الرحلة</h2>
          <p className="mb-5 mt-1 text-plum/75">يُحفظ تقدّمكِ باسمكِ وشعبتكِ لقياس أثر تحسّنكِ في هذه الوحدة.</p>
          <StudentForm sections={settings.sections} onSubmit={save} />
        </div>
      </Shell>
    );
  }

  if (!journey) {
    return (
      <Shell>
        {header}
        <div className="clay-card h-64 animate-pulse" />
      </Shell>
    );
  }

  const me: Student = student;
  const j: Journey = journey;

  /* ------------------------------ الحسابات ------------------------------ */
  const weakIds = j.pre ? j.pre.breakdown.filter((b) => b.total > 0 && pct(b.correct, b.total) < threshold).map((b) => b.skillId) : [];
  const basicDone = unit.basicSkills.filter((s) => j.skills[s.id]?.kind === "basic").length;
  const enrichDone = unit.enrichSkills.filter((s) => j.skills[s.id]?.kind === "enrich").length;
  const required = j.path === "remedial" ? weakIds.filter((id) => unit.basicSkills.some((s) => s.id === id)) : [];
  const canPost =
    Boolean(j.path) &&
    (j.path === "remedial"
      ? unit.basicSkills.length === 0 || (required.length ? required.every((id) => Boolean(j.skills[id])) : basicDone >= 1)
      : unit.enrichSkills.length === 0 || enrichDone >= 1);
  const planTarget = j.path === "remedial" ? required.length || unit.basicSkills.length : unit.enrichSkills.length;
  const planDone = j.path === "remedial" ? (required.length ? required.filter((id) => j.skills[id]).length : basicDone) : enrichDone;
  const planProgress = pct(Math.min(planDone, planTarget), Math.max(1, planTarget));

  const autoView: View = !j.path ? "pre" : j.post ? "impact" : "plan";
  let current: View = view ?? autoView;
  if (current === "post" && (!canPost || !hasPre)) current = "plan";
  if (current === "plan" && !j.path) current = "pre";
  if (current === "impact" && !j.post) current = autoView;

  /* ------------------------------ الإجراءات ------------------------------ */
  function persist(next: Journey) {
    setJourney(next);
    saveJourney(me, next);
  }

  async function send(partial: SendPartial, n?: { title: string; detail?: string }) {
    const payload: ResponseInput = {
      ref: uid("r_"),
      journeyId: j.journeyId,
      studentName: me.name,
      section: me.section,
      unitId: unit.id,
      unitTitle: unit.title,
      ...partial,
    };
    const outcome = await submitResponse(payload);
    if (n) setNotice({ ...n, outcome });
    return outcome;
  }

  function handlePre(res: QuizResult) {
    const breakdown = breakdownFor(unit, res);
    const recommended: PathKind = res.percent >= threshold ? "enrichment" : "remedial";
    persist({ ...j, pre: toTest(res, breakdown), recommended });
    setView("pre");
    scrollTop();
    void send(
      {
        path: "diagnostic",
        stage: "pre",
        status: "completed",
        score: res.correct,
        maxScore: res.total,
        percent: res.percent,
        breakdown,
        recommendedPath: recommended,
        prePercent: res.percent,
        answers: res.answers,
      },
      { title: "تم إرسال الاختبار القبلي ✓", detail: `نتيجتكِ ${res.percent}% — اطّلعي على تحليل مهاراتكِ والمسار المقترح لكِ.` },
    );
  }

  function choosePath(p: PathKind) {
    setOpenSkill(null);
    setView("plan");
    scrollTop();
    if (j.path === p) return;
    persist({ ...j, path: p });
    void send({ path: p, stage: "path", status: "started", prePercent: j.pre?.percent ?? null, recommendedPath: j.recommended ?? null });
  }

  async function handleRemedial(skill: BasicSkill, r: RemedialResult) {
    const status: ResponseStatus = r.percent >= threshold ? "completed" : "needs_support";
    persist({ ...j, skills: { ...j.skills, [skill.id]: { kind: "basic", status, percent: r.percent, at: new Date().toISOString() } } });
    await send(
      {
        path: "remedial",
        stage: "skill",
        skillId: skill.id,
        skillTitle: skill.title,
        status,
        score: r.correct,
        maxScore: r.total,
        percent: r.percent,
        answers: r.answers,
        prePercent: j.pre?.percent ?? null,
      },
      status === "completed"
        ? { title: "أحسنتِ! أتقنتِ المهارة 🎉", detail: `حققتِ ${r.percent}% في الاختبار العلاجي لمهارة «${skill.title}».` }
        : { title: "تم إرسال محاولتكِ ✓", detail: `حققتِ ${r.percent}%، راجعي الشرح وأعيدي المحاولة لتصلي إلى ${threshold}% فأكثر.` },
    );
  }

  async function handleProject(skill: EnrichSkill, d: ProjectData) {
    persist({ ...j, skills: { ...j.skills, [skill.id]: { kind: "enrich", status: "submitted", percent: d.selfPercent, at: new Date().toISOString() } } });
    await send(
      {
        path: "enrichment",
        stage: "project",
        skillId: skill.id,
        skillTitle: skill.title,
        status: "submitted",
        workType: d.workType,
        workLink: d.workLink,
        workDescription: d.workDescription,
        answers: d.answers,
        score: d.selfScore,
        maxScore: d.selfMax,
        percent: d.selfPercent,
        prePercent: j.pre?.percent ?? null,
      },
      { title: "تم تسليم عملكِ الإثرائي بنجاح 🚀", detail: `استلمت المنصة عملكِ في «${skill.title}» وسيظهر في لوحة المعلمة للتقييم والتوثيق.` },
    );
  }

  function handlePost(res: QuizResult) {
    const breakdown = breakdownFor(unit, res);
    const pre = j.pre?.percent ?? null;
    const improvement = pre !== null ? res.percent - pre : null;
    persist({ ...j, post: toTest(res, breakdown), completedAt: new Date().toISOString() });
    setPostOutcome(null);
    setCelebrate(true);
    setView("impact");
    scrollTop();
    void send({
      path: j.path ?? "remedial",
      stage: "post",
      status: "completed",
      score: res.correct,
      maxScore: res.total,
      percent: res.percent,
      breakdown,
      prePercent: pre,
      postPercent: res.percent,
      improvement,
      answers: res.answers,
    }).then(setPostOutcome);
  }

  function openPost() {
    setPostKey((k) => k + 1);
    setView("post");
    scrollTop();
  }

  async function restart() {
    const ok = await confirm({
      title: "بدء رحلة جديدة",
      message: "هل تريدين بدء رحلة جديدة لهذه الوحدة؟ سيبدأ قياس جديد من الاختبار القبلي، وتبقى نتائجكِ السابقة محفوظة في سجل المعلمة.",
      confirmLabel: "نعم، ابدئي من جديد",
    });
    if (!ok) return;
    persist(newJourney(unit.id));
    setView(null);
    setOpenSkill(null);
    setCelebrate(false);
    scrollTop();
  }

  /* ------------------------------- الخطوات ------------------------------- */
  const steps: { label: string; done: boolean; enabled: boolean; target: View }[] = [
    { label: "الاختبار القبلي", done: Boolean(j.pre) || !hasPre, enabled: true, target: "pre" },
    { label: "اختيار المسار", done: Boolean(j.path), enabled: Boolean(j.pre) || !hasPre, target: "pre" },
    { label: "تنفيذ الخطة", done: canPost, enabled: Boolean(j.path), target: "plan" },
    { label: "الاختبار البعدي", done: Boolean(j.post), enabled: canPost && hasPre, target: "post" },
    { label: "قياس الأثر", done: Boolean(j.post), enabled: Boolean(j.post), target: "impact" },
  ];
  const activeStep = current === "pre" ? (j.pre || !hasPre ? 1 : 0) : current === "plan" ? 2 : current === "post" ? 3 : 4;

  const pathChoice = <PathChoice unit={unit} current={j.path} recommended={j.recommended} weakCount={weakIds.length} onChoose={choosePath} />;

  /* ------------------------------- العرض ------------------------------- */
  let body: ReactNode;

  if (current === "pre") {
    if (!hasPre) {
      body = (
        <div className="space-y-6">
          <div className="clay-card p-6 text-plum/80">لا يتوفر اختبار قبلي لهذه الوحدة حالياً — اختاري مساركِ مباشرة.</div>
          {pathChoice}
        </div>
      );
    } else if (!j.pre) {
      body = (
        <div className="grid items-start gap-6 lg:grid-cols-[320px_1fr]">
          <aside className="clay-card space-y-4 p-6 lg:sticky lg:top-28">
            <ClayIcon icon={ClipboardList} size="lg" />
            <h2 className="font-display text-2xl font-semibold text-deep">الاختبار القبلي التشخيصي</h2>
            <p className="text-sm leading-7 text-plum/80">
              يساعد هذا الاختبار القصير على تحليل مستوى إتقانكِ لكل مهارة أساسية في الوحدة واقتراح المسار الأنسب لكِ. لا يؤثر على درجاتكِ.
            </p>
            <ul className="space-y-2 text-sm font-medium text-deep">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-mauve" /> {preQuestions.length} أسئلة اختيار من متعدد
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-mauve" /> يغطي {unit.basicSkills.filter((s) => s.diagnostic.length).length} مهارات أساسية
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-mauve" /> نتيجة فورية وتحليل لكل مهارة
              </li>
            </ul>
          </aside>
          <QuizRunner
            questions={preQuestions}
            reveal={false}
            onSubmit={handlePre}
            title="أجيبي بتركيز عن الأسئلة التالية"
            submitLabel="إرسال الاختبار القبلي"
          />
        </div>
      );
    } else {
      body = (
        <div className="space-y-8">
          <PreAnalysis pre={j.pre} threshold={threshold} recommended={j.recommended} />
          {pathChoice}
        </div>
      );
    }
  } else if (current === "plan" && j.path) {
    const isRem = j.path === "remedial";
    const items: PlanItem[] = isRem
      ? [...unit.basicSkills]
          .sort((a, b) => Number(weakIds.includes(b.id)) - Number(weakIds.includes(a.id)))
          .map((skill) => ({ kind: "basic" as const, skill }))
      : unit.enrichSkills.map((skill) => ({ kind: "enrich" as const, skill }));

    body = (
      <div className="space-y-6">
        <div className="clay-card p-6 sm:p-7">
          <div className="flex flex-wrap items-center gap-5">
            <div className="relative h-24 w-24 shrink-0">
              <Image src={isRem ? "/images/path-remedial.jpg" : "/images/path-enrich.jpg"} alt="" fill sizes="96px" className="object-contain mix-blend-multiply soft-edge" />
            </div>
            <div className="min-w-[220px] flex-1">
              <Chip tone={isRem ? "mauve" : "plum"}>{isRem ? "الخطة العلاجية" : "الخطة الإثرائية"}</Chip>
              <h2 className="mt-2 font-display text-2xl font-semibold text-deep">
                {isRem ? "خطتكِ العلاجية للمهارات الأساسية" : "خطتكِ الإثرائية للمهارات المتقدمة"}
              </h2>
              <p className="mt-1 text-sm leading-7 text-plum/75">
                {isRem
                  ? required.length
                    ? `ابدئي بالمهارات ذات الأولوية العلاجية (${required.length}) ثم أكملي بقية المهارات إن رغبتِ.`
                    : "أتقنتِ المهارات في الاختبار القبلي — راجعي مهارة واحدة على الأقل أو انتقلي للمسار الإثرائي."
                  : "نفّذي عملاً إثرائياً واحداً على الأقل وارفعي رابطه أو وصفه، ثم انتقلي للاختبار البعدي."}
              </p>
              <div className="mt-3 flex items-center gap-3">
                <ProgressBar value={planProgress} className="max-w-sm" />
                <span className="text-sm font-bold text-plum">{planProgress}%</span>
              </div>
            </div>
            <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => choosePath(isRem ? "enrichment" : "remedial")}>
              <RefreshCw size={15} /> التحويل إلى المسار {isRem ? "الإثرائي" : "العلاجي"}
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {items.length === 0 && (
            <EmptyState icon={ClipboardList} title="لا توجد مهارات في هذا المسار بعد" text="ستضيف المعلمة المهارات قريباً." />
          )}
          {items.map((it, i) => {
            const s = it.skill;
            const prog = j.skills[s.id];
            const weak = it.kind === "basic" && weakIds.includes(s.id);
            const open = openSkill === s.id;
            return (
              <div key={s.id} className={cn("clay-card overflow-hidden", open && "ring-2 ring-lilac")}>
                <button type="button" onClick={() => setOpenSkill(open ? null : s.id)} className="flex w-full items-center gap-4 p-5 text-right">
                  <span className={cn("clay-icon grid h-12 w-12 shrink-0 place-items-center rounded-2xl font-display text-lg", it.kind === "enrich" && "tone-mauve")}>
                    <span className="relative z-10">{i + 1}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-semibold text-deep">{s.title}</p>
                    {s.outcome && <p className="mt-0.5 line-clamp-1 text-sm text-plum/70">{s.outcome}</p>}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {weak && <Chip tone="warning">أولوية علاجية</Chip>}
                      {prog ? (
                        <Chip tone={prog.status === "completed" ? "success" : prog.status === "needs_support" ? "warning" : "info"}>
                          {prog.status === "completed"
                            ? `منجزة ✓ ${prog.percent ?? ""}%`
                            : prog.status === "needs_support"
                              ? `تحتاج إعادة • ${prog.percent ?? 0}%`
                              : "تم التسليم ✓"}
                        </Chip>
                      ) : (
                        <Chip tone="white">لم تبدأ بعد</Chip>
                      )}
                    </div>
                  </div>
                  <ChevronDown className={cn("shrink-0 text-mauve transition", open && "rotate-180")} />
                </button>
                {open && (
                  <div className="border-t border-lilac/50 bg-white/40 p-4 sm:p-6">
                    {it.kind === "basic" ? (
                      <RemedialSkillPanel
                        skill={it.skill}
                        threshold={threshold}
                        previous={prog}
                        onComplete={(r) => void handleRemedial(it.skill, r)}
                      />
                    ) : (
                      <EnrichmentSkillPanel skill={it.skill} previous={prog} onSubmit={(d) => handleProject(it.skill, d)} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="clay-card flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-4">
            <ClayIcon icon={canPost && hasPre ? TrendingUp : Lock} tone={canPost && hasPre ? "plum" : "lilac"} size="lg" />
            <div>
              <p className="font-display text-xl font-semibold text-deep">الاختبار البعدي وقياس الأثر</p>
              <p className="text-sm leading-7 text-plum/75">
                {!hasPre
                  ? "لا يتوفر اختبار بعدي لهذه الوحدة حالياً."
                  : canPost
                    ? j.post
                      ? `أكملتِ الاختبار البعدي بنتيجة ${j.post.percent}% — يمكنكِ إعادته بعد مزيد من التدريب.`
                      : "أنتِ جاهزة! قيسي أثر خطتكِ الآن."
                    : isRem
                      ? `أكملي المهارات ذات الأولوية (${required.filter((id) => j.skills[id]).length} / ${required.length || 1}) لفتح الاختبار البعدي.`
                      : "سلّمي عملاً إثرائياً واحداً على الأقل لفتح الاختبار البعدي."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {j.post && (
              <button type="button" className="clay-btn-soft" onClick={() => setView("impact")}>
                <Trophy size={18} /> عرض قياس الأثر
              </button>
            )}
            <button type="button" className="clay-btn" disabled={!canPost || !hasPre} onClick={openPost}>
              {j.post ? "إعادة الاختبار البعدي" : "ابدئي الاختبار البعدي"} <ArrowLeft size={18} />
            </button>
          </div>
        </div>
      </div>
    );
  } else if (current === "post") {
    body = (
      <div className="grid items-start gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="clay-card space-y-4 p-6 lg:sticky lg:top-28">
          <ClayIcon icon={Target} size="lg" />
          <h2 className="font-display text-2xl font-semibold text-deep">الاختبار البعدي</h2>
          <p className="text-sm leading-7 text-plum/80">
            يقيس الاختبار البعدي المهارات نفسها التي قاسها الاختبار القبلي، لنحسب أثر خطتكِ بدقة ونسبة تحسّنكِ.
          </p>
          {j.pre && (
            <div className="clay-inset p-4 text-center">
              <p className="text-xs font-bold text-mauve">نتيجتكِ في الاختبار القبلي</p>
              <p className="font-display text-3xl font-semibold text-deep">{j.pre.percent}%</p>
            </div>
          )}
          <button type="button" className="clay-btn-soft clay-btn-sm w-full" onClick={() => setView("plan")}>
            <ArrowRight size={15} /> العودة إلى الخطة
          </button>
        </aside>
        <QuizRunner
          key={postKey}
          questions={preQuestions}
          reveal={false}
          onSubmit={handlePost}
          title="أجيبي عن الأسئلة لقياس أثر التحسن"
          submitLabel="إرسال الاختبار البعدي"
        />
      </div>
    );
  } else if (current === "impact" && j.post) {
    const post = j.post;
    const pre = j.pre?.percent ?? null;
    const diff = pre !== null ? post.percent - pre : null;
    const fb = feedbackFor(pre, post.percent);
    const preMap = new Map((j.pre?.breakdown ?? []).map((b) => [b.skillId, pct(b.correct, b.total)]));
    body = (
      <div className="space-y-6">
        <div className="clay-card relative overflow-hidden p-6 sm:p-9">
          {celebrate && (diff ?? 1) > 0 && <Confetti />}
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <Chip tone="plum">
                <TrendingUp size={13} /> قياس أثر التحسين
              </Chip>
              <h2 className="mt-4 font-display text-3xl font-semibold text-deep md:text-4xl">{fb.title}</h2>
              <p className="mt-2 text-lg leading-8 text-plum/80">{fb.message}</p>
              <div className="mt-6 grid grid-cols-3 gap-3">
                <ImpactStat label="قبل الخطة" value={pre} suffix="%" />
                <ImpactStat label="بعد الخطة" value={post.percent} suffix="%" dark />
                <ImpactStat label="مقدار التحسن" value={diff} isSigned />
              </div>
              {pre !== null && (
                <p className="mt-3 text-sm font-bold text-mauve">
                  نسبة التحسن: {relativeGain(pre, post.percent)}% مقارنة بالأداء القبلي ({signed(post.percent - pre)} نقطة)
                </p>
              )}
              <div className="mt-5">
                {postOutcome ? (
                  <OutcomeLines outcome={postOutcome} />
                ) : (
                  <p className="flex items-center gap-2 text-sm font-medium text-mauve">
                    <Spinner /> جارٍ إرسال النتيجة إلى سجل المعلمة...
                  </p>
                )}
              </div>
            </div>
            <ImpactBars pre={pre} post={post.percent} />
          </div>
        </div>

        {post.breakdown.length > 0 && (
          <div className="clay-card p-6 sm:p-8">
            <h3 className="font-display text-xl font-semibold text-deep">مقارنة إتقان المهارات قبل الخطة وبعدها</h3>
            <div className="mt-4 overflow-x-auto">
              <table className="table-clay w-full min-w-[520px] text-sm">
                <thead>
                  <tr>
                    <th>المهارة</th>
                    <th>قبل</th>
                    <th>بعد</th>
                    <th>التغيّر</th>
                  </tr>
                </thead>
                <tbody>
                  {post.breakdown.map((b) => {
                    const after = pct(b.correct, b.total);
                    const before = preMap.get(b.skillId);
                    const d = before === undefined ? null : after - before;
                    return (
                      <tr key={b.skillId}>
                        <td className="font-bold text-deep">{b.title}</td>
                        <td>{before === undefined ? "—" : `${before}%`}</td>
                        <td className="font-bold text-plum">{after}%</td>
                        <td>{d === null ? "—" : <Chip tone={d > 0 ? "success" : d === 0 ? "lilac" : "warning"}>{signed(d)}</Chip>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button type="button" className="clay-btn-soft" onClick={() => setView("plan")}>
            <ArrowRight size={18} /> العودة إلى الخطة
          </button>
          {j.path === "remedial" && unit.enrichSkills.length > 0 && (
            <button type="button" className="clay-btn" onClick={() => choosePath("enrichment")}>
              <Rocket size={18} /> انطلقي إلى المسار الإثرائي
            </button>
          )}
          {hasPre && (
            <button type="button" className="clay-btn-soft" onClick={openPost}>
              <RotateCcw size={18} /> إعادة الاختبار البعدي
            </button>
          )}
          <button type="button" className="clay-btn-soft" onClick={restart}>
            <RefreshCw size={18} /> بدء رحلة جديدة
          </button>
          <Link href="/#impact" className="clay-btn-soft">
            <Trophy size={18} /> لوحة أثري
          </Link>
        </div>
      </div>
    );
  }

  return (
    <Shell>
      {header}
      <nav className="clay-card p-2.5 sm:p-3" aria-label="مراحل الرحلة">
        <ol className="flex items-center gap-1 overflow-x-auto">
          {steps.map((s, i) => (
            <li key={s.label} className="flex min-w-max flex-1 items-center gap-1">
              <button
                type="button"
                disabled={!s.enabled}
                onClick={() => setView(s.target)}
                className={cn(
                  "flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-bold transition",
                  i === activeStep ? "bg-orchid text-blush shadow" : s.done ? "text-plum hover:bg-lilac-100" : "text-mauve",
                  !s.enabled && "cursor-not-allowed opacity-55",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 w-7 place-items-center rounded-full text-xs font-extrabold",
                    i === activeStep ? "bg-white/20" : s.done ? "bg-emerald-100 text-emerald-700" : "bg-lilac-100",
                  )}
                >
                  {s.done && i !== activeStep ? <CheckCircle2 size={15} /> : i + 1}
                </span>
                {s.label}
              </button>
              {i < steps.length - 1 && <span className="h-0.5 min-w-4 flex-1 rounded bg-lilac-200" />}
            </li>
          ))}
        </ol>
      </nav>
      <div key={current} className="animate-fade-up">
        {body}
      </div>
      <SubmitNotice notice={notice} onClose={() => setNotice(null)} />
      {dialog}
    </Shell>
  );
}

/* ============================== مكونات فرعية ============================== */

function Shell({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">{children}</div>;
}

function UnitHeader({ unit, index }: { unit: Unit; index: number }) {
  return (
    <div className="clay-card relative overflow-hidden p-6 sm:p-8">
      <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
        <div>
          <Link href="/#units" className="inline-flex items-center gap-1.5 text-sm font-bold text-mauve hover:text-plum">
            <ArrowRight size={16} /> العودة إلى الوحدات
          </Link>
          <p className="mt-4 text-sm font-extrabold text-mauve">{unitOrdinal(index)}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold leading-tight text-deep md:text-4xl">{unit.title}</h1>
          <p className="mt-3 max-w-2xl leading-8 text-plum/80">{unit.description}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Chip tone="mauve">{unit.basicSkills.length} مهارات أساسية (علاجية)</Chip>
            <Chip tone="plum">{unit.enrichSkills.length} مهارات إثرائية</Chip>
          </div>
        </div>
        <div className="relative mx-auto h-40 w-40 md:h-48 md:w-48">
          <Image src={unitIcon(unit.icon).src} alt="" fill priority sizes="200px" className="animate-float object-contain mix-blend-multiply soft-edge" />
        </div>
      </div>
    </div>
  );
}

function PreAnalysis({ pre, threshold, recommended }: { pre: TestResult; threshold: number; recommended?: PathKind }) {
  return (
    <div className="clay-card p-6 sm:p-8">
      <div className="grid items-center gap-8 md:grid-cols-[auto_1fr]">
        <div className="text-center">
          <ScoreRing value={pre.percent} size={150} label="الاختبار القبلي" />
          <p className="mt-2 text-sm font-bold text-mauve">
            {pre.score} من {pre.total} إجابات صحيحة
          </p>
        </div>
        <div>
          <h2 className="font-display text-2xl font-semibold text-deep">تحليل نواتج التعلم في الاختبار القبلي</h2>
          <p className="mt-1 text-sm text-plum/75">مستوى إتقانكِ لكل مهارة أساسية (حد الإتقان {threshold}%)</p>
          <div className="mt-4 space-y-3">
            {pre.breakdown.map((b) => {
              const p = pct(b.correct, b.total);
              const ok = p >= threshold;
              return (
                <div key={b.skillId}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="font-bold text-deep">{b.title}</span>
                    <Chip tone={ok ? "success" : "warning"}>
                      {ok ? "متقنة" : "تحتاج دعماً"} • {p}%
                    </Chip>
                  </div>
                  <ProgressBar value={p} tone={ok ? "plum" : "mauve"} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {recommended && (
        <div className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl bg-[linear-gradient(135deg,#a98ca5,#8c6d88_40%,#765a73)] p-5 text-blush">
          <ClayIcon icon={recommended === "remedial" ? LifeBuoy : Rocket} tone="lilac" />
          <div className="flex-1">
            <p className="text-sm text-lilac">المسار المقترح لكِ بناءً على التحليل</p>
            <p className="font-display text-xl font-semibold">
              المسار {PATH_LABELS[recommended]} —{" "}
              {recommended === "remedial" ? "لتعزيز المهارات التي تحتاج دعماً" : "أتقنتِ المهارات الأساسية، انطلقي نحو التميّز!"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function PathChoice({
  unit,
  current,
  recommended,
  weakCount,
  onChoose,
}: {
  unit: Unit;
  current?: PathKind;
  recommended?: PathKind;
  weakCount: number;
  onChoose: (p: PathKind) => void;
}) {
  const cards: { key: PathKind; img: string; title: string; sub: string; points: string[]; meta: string }[] = [
    {
      key: "remedial",
      img: "/images/path-remedial.jpg",
      title: "المسار العلاجي",
      sub: "تعزيز المهارات الأساسية وسدّ الفجوات",
      points: ["شرح مبسّط خطوة بخطوة", "أنشطة تفاعلية وتطبيقات عملية قصيرة", "اختبار علاجي قصير بعد كل مهارة"],
      meta: `${unit.basicSkills.length} مهارات أساسية${weakCount ? ` • ${weakCount} بحاجة إلى دعم` : ""}`,
    },
    {
      key: "enrichment",
      img: "/images/path-enrich.jpg",
      title: "المسار الإثرائي",
      sub: "مهارات متقدمة ومشاريع تقنية إبداعية",
      points: ["تصميم نماذج ومشاريع تقنية", "كود أو سيناريو أو إنفوجرافيك أو عرض", "رفع رابط العمل والإجابة عن أسئلة تطبيقية"],
      meta: `${unit.enrichSkills.length} مهارات إثرائية`,
    },
  ];
  return (
    <div>
      <h3 className="mb-4 font-display text-2xl font-semibold text-deep">اختاري مساركِ في هذه الوحدة</h3>
      <div className="grid gap-5 md:grid-cols-2">
        {cards.map((c) => {
          const active = current === c.key;
          return (
            <div key={c.key} className={cn("clay-card relative flex flex-col p-6 transition", active && "ring-4 ring-orchid/35")}>
              {recommended === c.key && (
                <span className="absolute left-5 top-5">
                  <Chip tone="plum">
                    <Sparkles size={12} /> موصى به لكِ
                  </Chip>
                </span>
              )}
              <div className="relative mx-auto h-36 w-36">
                <Image src={c.img} alt="" fill sizes="150px" className="object-contain mix-blend-multiply soft-edge" />
              </div>
              <h4 className="mt-3 font-display text-2xl font-semibold text-deep">{c.title}</h4>
              <p className="text-plum/75">{c.sub}</p>
              <ul className="mt-4 space-y-2 text-sm font-medium text-deep">
                {c.points.map((p) => (
                  <li key={p} className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="shrink-0 text-mauve" /> {p}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs font-bold text-mauve">{c.meta}</p>
              <button type="button" onClick={() => onChoose(c.key)} className={cn("mt-5", active ? "clay-btn-soft" : "clay-btn")}>
                {active ? "مساركِ الحالي — متابعة الخطة" : "اختيار هذا المسار"} <ArrowLeft size={18} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ImpactStat({
  label,
  value,
  suffix = "",
  dark = false,
  isSigned = false,
}: {
  label: string;
  value: number | null;
  suffix?: string;
  dark?: boolean;
  isSigned?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl p-4 text-center",
        dark ? "bg-[linear-gradient(150deg,#b597b0,#8c6d88_45%,#765a73)] text-blush shadow-[0_16px_28px_-14px_rgba(118,90,115,0.7)]" : "clay-inset text-deep",
      )}
    >
      <p className={cn("text-xs font-bold", dark ? "text-lilac" : "text-mauve")}>{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold">
        {value === null ? "—" : <CountUp value={value} prefix={isSigned && value > 0 ? "+" : ""} suffix={suffix} />}
      </p>
    </div>
  );
}

function ImpactBars({ pre, post }: { pre: number | null; post: number }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 150);
    return () => clearTimeout(t);
  }, []);
  const bars = [
    { label: "قبل الخطة", v: pre ?? 0, cls: "bg-[linear-gradient(180deg,#efe9f7,#cfc3e4)] text-plum" },
    { label: "بعد الخطة", v: post, cls: "bg-[linear-gradient(180deg,#a38d97,#8c6d88_55%,#765a73)] text-blush" },
  ];
  return (
    <div className="clay-inset flex h-72 items-end justify-center gap-10 px-8 pb-5 pt-8">
      {bars.map((b) => (
        <div key={b.label} className="flex h-full w-24 flex-col items-center justify-end gap-2">
          <div
            className={cn(
              "flex w-full items-start justify-center rounded-b-lg rounded-t-[1.4rem] pt-2 text-lg font-extrabold shadow-[0_14px_24px_-14px_rgba(118,90,115,0.6)] transition-[height] duration-1000 ease-out",
              b.cls,
            )}
            style={{ height: shown ? `${Math.max(12, b.v * 0.82)}%` : "12%" }}
          >
            {b.v}%
          </div>
          <span className="text-sm font-bold text-plum">{b.label}</span>
        </div>
      ))}
    </div>
  );
}
