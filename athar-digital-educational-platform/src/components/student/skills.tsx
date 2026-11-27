"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { BookOpen, CheckCircle2, ClipboardList, Lightbulb, ListChecks, Puzzle, Send, Sparkles, Star } from "lucide-react";
import {
  FALLBACK_DELIVERABLES,
  RUBRIC_LEVELS,
  cn,
  pct,
  type AnswerItem,
  type BasicSkill,
  type EnrichSkill,
} from "@/lib/shared";
import type { SkillProgress } from "@/lib/client";
import { Chip, ClayIcon, Spinner } from "../ui";
import { InlineText, QuizRunner, type QuizResult } from "./quiz";
import { BinaryWidget, HtmlPlayground, LogicWidget, MatchingActivity } from "./widgets";

/* ------------------------------- نص منسّق ------------------------------- */

const BULLET = /^[•\-–]\s*/;
const NUMBER = /^(\d+)[.)-]\s*/;

export function RichText({ text }: { text: string }) {
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  return (
    <div className="space-y-4 text-[15.5px] leading-8 text-deep/90">
      {blocks.map((block, bi) => (
        <div key={bi} className="space-y-2">
          {block
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean)
            .map((line, li) => {
              if (BULLET.test(line)) {
                return (
                  <p key={li} className="flex gap-2.5">
                    <span className="mt-3 h-2 w-2 shrink-0 rounded-[3px] bg-mauve" />
                    <span>
                      <InlineText text={line.replace(BULLET, "")} />
                    </span>
                  </p>
                );
              }
              const num = line.match(NUMBER);
              if (num) {
                return (
                  <p key={li} className="flex gap-2.5">
                    <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-lilac-100 text-xs font-extrabold text-plum">
                      {num[1]}
                    </span>
                    <span>
                      <InlineText text={line.replace(NUMBER, "")} />
                    </span>
                  </p>
                );
              }
              return (
                <p key={li}>
                  <InlineText text={line} />
                </p>
              );
            })}
        </div>
      ))}
    </div>
  );
}

function Block({
  n,
  icon,
  title,
  aside,
  children,
}: {
  n: number;
  icon: LucideIcon;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="clay-panel p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <ClayIcon icon={icon} size="sm" tone={n % 2 ? "plum" : "mauve"} />
        <div>
          <p className="text-xs font-extrabold text-mauve">الخطوة {n}</p>
          <h4 className="font-display text-lg font-semibold text-deep">{title}</h4>
        </div>
        {aside && <div className="ms-auto">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/* ============================ المسار العلاجي ============================ */

export type RemedialResult = { correct: number; total: number; percent: number; answers: AnswerItem[] };

export function RemedialSkillPanel({
  skill,
  threshold,
  previous,
  onComplete,
}: {
  skill: BasicSkill;
  threshold: number;
  previous?: SkillProgress;
  onComplete: (r: RemedialResult) => void;
}) {
  const [done, setDone] = useState<boolean[]>(() => skill.activities.map(() => false));
  const [reflection, setReflection] = useState("");
  const [match, setMatch] = useState<{ correct: number; total: number } | null>(null);
  const [quizKey, setQuizKey] = useState(0);
  const [last, setLast] = useState<number | null>(null);

  const hasInteractive = skill.widget !== "none" || skill.matching.length >= 2;
  let step = 1;
  const nExplain = step++;
  const nInteractive = hasInteractive ? step++ : 0;
  const nActivities = skill.activities.length ? step++ : 0;
  const nQuiz = step++;

  function extras(): AnswerItem[] {
    const out: AnswerItem[] = [];
    if (skill.activities.length) {
      const doneList = skill.activities.filter((_, i) => done[i]);
      out.push({
        q: "الأنشطة التطبيقية المنجزة",
        a: `${doneList.length} من ${skill.activities.length}${doneList.length ? ` — ${doneList.join(" / ")}` : ""}`,
      });
    }
    if (match) out.push({ q: "نشاط المطابقة", a: `${match.correct} من ${match.total}` });
    if (reflection.trim()) out.push({ q: "ماذا تعلّمتُ من هذه المهارة؟", a: reflection.trim() });
    return out;
  }

  function handleQuiz(res: QuizResult) {
    setLast(res.percent);
    onComplete({ correct: res.correct, total: res.total, percent: res.percent, answers: [...res.answers, ...extras()] });
  }

  return (
    <div className="space-y-5">
      {previous && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 size={18} />
          سبق أن أنجزتِ هذه المهارة{previous.percent !== null ? ` بنسبة ${previous.percent}%` : ""} — يمكنكِ المراجعة وإعادة المحاولة في أي وقت.
        </div>
      )}

      <Block n={nExplain} icon={BookOpen} title="الشرح المبسّط">
        {skill.outcome && (
          <div className="mb-4 flex gap-2 rounded-2xl bg-lilac-100/80 p-4 text-sm leading-7 text-plum">
            <Lightbulb size={18} className="mt-1 shrink-0" />
            <span>
              <b>ناتج التعلم: </b>
              {skill.outcome}
            </span>
          </div>
        )}
        <RichText text={skill.explanation} />
        {skill.keyPoints.length > 0 && (
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {skill.keyPoints.map((k, i) => (
              <div key={i} className="flex items-start gap-2 rounded-xl bg-white p-3 text-sm leading-7 ring-1 ring-lilac/60">
                <CheckCircle2 size={17} className="mt-1 shrink-0 text-mauve" />
                <span>
                  <InlineText text={k} />
                </span>
              </div>
            ))}
          </div>
        )}
        {skill.example && (
          <div className="mt-5">
            <p className="mb-2 text-sm font-extrabold text-mauve">مثال توضيحي</p>
            <pre dir="auto" className="clay-inset overflow-x-auto whitespace-pre-wrap p-4 font-mono text-[13.5px] leading-7 text-deep">
              {skill.example}
            </pre>
          </div>
        )}
      </Block>

      {hasInteractive && (
        <Block n={nInteractive} icon={Puzzle} title="نشاط تفاعلي">
          <div className="space-y-4">
            {skill.widget === "binary" && <BinaryWidget />}
            {skill.widget === "logic" && <LogicWidget />}
            {skill.widget === "html" && <HtmlPlayground initial={skill.widgetCode || skill.example} />}
            {skill.matching.length >= 2 && (
              <MatchingActivity pairs={skill.matching} onChecked={(c, t) => setMatch({ correct: c, total: t })} />
            )}
          </div>
        </Block>
      )}

      {skill.activities.length > 0 && (
        <Block
          n={nActivities}
          icon={ListChecks}
          title="أنشطة وتطبيقات عملية قصيرة"
          aside={
            <Chip tone="lilac">
              {done.filter(Boolean).length} / {skill.activities.length}
            </Chip>
          }
        >
          <ul className="space-y-2.5">
            {skill.activities.map((a, i) => (
              <li key={i}>
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition",
                    done[i] ? "border-emerald-200 bg-emerald-50/70" : "border-lilac/60 bg-white hover:border-mauve",
                  )}
                >
                  <input
                    type="checkbox"
                    className="mt-1.5 h-4 w-4 accent-orchid"
                    checked={done[i]}
                    onChange={() => setDone((prev) => prev.map((v, k) => (k === i ? !v : v)))}
                  />
                  <span className="leading-7 text-deep">
                    <InlineText text={a} />
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <label className="mt-4 block">
            <span className="mb-2 block text-sm font-bold text-plum">ماذا تعلّمتِ من هذه المهارة؟ (اختياري)</span>
            <textarea
              rows={2}
              className="clay-input"
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="اكتبي جملة أو جملتين بأسلوبكِ..."
            />
          </label>
        </Block>
      )}

      <Block
        n={nQuiz}
        icon={ClipboardList}
        title="الاختبار العلاجي القصير"
        aside={<Chip tone="mauve">الإتقان: {threshold}% فأكثر</Chip>}
      >
        {skill.check.length > 0 ? (
          <QuizRunner
            key={quizKey}
            bare
            questions={skill.check}
            reveal
            onSubmit={handleQuiz}
            onRetry={() => {
              setQuizKey((k) => k + 1);
              setLast(null);
            }}
            submitLabel="إرسال الاختبار العلاجي"
          />
        ) : (
          <button
            type="button"
            className="clay-btn"
            onClick={() => {
              const n = done.filter(Boolean).length;
              onComplete({ correct: n, total: skill.activities.length, percent: pct(n, Math.max(1, skill.activities.length)), answers: extras() });
            }}
          >
            <CheckCircle2 size={18} /> تأكيد إنجاز المهارة وإرسالها
          </button>
        )}
        {last !== null && last < threshold && (
          <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
            راجعي الشرح والأنشطة ثم أعيدي المحاولة لتصلي إلى {threshold}% فأكثر — أنتِ قادرة! 💪
          </p>
        )}
        {last !== null && last >= threshold && (
          <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
            أحسنتِ! أتقنتِ المهارة 🎉 انتقلي إلى المهارة التالية في خطتكِ.
          </p>
        )}
      </Block>
    </div>
  );
}

/* ============================ المسار الإثرائي ============================ */

export type ProjectData = {
  workType: string;
  workLink: string | null;
  workDescription: string | null;
  answers: AnswerItem[];
  selfScore: number | null;
  selfMax: number | null;
  selfPercent: number | null;
};

export function EnrichmentSkillPanel({
  skill,
  previous,
  onSubmit,
}: {
  skill: EnrichSkill;
  previous?: SkillProgress;
  onSubmit: (d: ProjectData) => Promise<void>;
}) {
  const deliverables = skill.deliverables.length ? skill.deliverables : FALLBACK_DELIVERABLES;
  const [workType, setWorkType] = useState(deliverables[0] ?? "رابط مشروع");
  const [link, setLink] = useState("");
  const [desc, setDesc] = useState("");
  const [answers, setAnswers] = useState<string[]>(() => skill.questions.map(() => ""));
  const [rubric, setRubric] = useState<number[]>(() => skill.rubric.map(() => 0));
  const [own, setOwn] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const l = link.trim();
    if (l && !/^(https?:\/\/)?[^\s/.]+\.[^\s]{2,}$/i.test(l)) {
      setError("يرجى إدخال رابط صحيح للعمل (مثال: https://...)");
      return;
    }
    if (!l && desc.trim().length < 15) {
      setError("أضيفي رابط العمل أو اكتبي وصفاً واضحاً له (15 حرفاً على الأقل)");
      return;
    }
    if (answers.some((a) => a.trim().length < 3)) {
      setError("يرجى الإجابة عن جميع الأسئلة التطبيقية");
      return;
    }
    if (rubric.some((r) => r === 0)) {
      setError("يرجى إكمال التقييم الذاتي لجميع المعايير");
      return;
    }
    if (!own) {
      setError("يرجى تأكيد أن العمل من إنتاجكِ");
      return;
    }
    setBusy(true);
    const selfMax = rubric.length * 4;
    const selfScore = rubric.reduce((a, b) => a + b, 0);
    try {
      await onSubmit({
        workType,
        workLink: l ? (/^https?:\/\//i.test(l) ? l : `https://${l}`) : null,
        workDescription: desc.trim() || null,
        answers: [
          ...skill.questions.map((q, i) => ({ q, a: answers[i].trim() })),
          ...skill.rubric.map((r, i) => ({ q: `تقييم ذاتي — ${r}`, a: RUBRIC_LEVELS[rubric[i] - 1] ?? "—" })),
        ],
        selfScore: selfMax ? selfScore : null,
        selfMax: selfMax || null,
        selfPercent: selfMax ? pct(selfScore, selfMax) : null,
      });
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {previous && (
        <div className="flex items-center gap-2 rounded-2xl bg-violet-50 px-4 py-3 text-sm font-medium text-violet-900">
          <CheckCircle2 size={18} />
          سبق أن سلّمتِ هذا العمل — يمكنكِ إرسال نسخة محدّثة في أي وقت.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <div className="clay-panel p-5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-mauve">
            <Sparkles size={16} /> المهمة الإثرائية المطلوبة
          </div>
          {skill.description && <p className="mt-2 text-sm leading-7 text-plum/80">{skill.description}</p>}
          <p className="mt-3 leading-8 text-deep">
            <InlineText text={skill.task} />
          </p>
          {skill.outcome && (
            <p className="mt-3 rounded-xl bg-lilac-100/80 p-3 text-sm leading-7 text-plum">
              <b>ناتج التعلم: </b>
              {skill.outcome}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {deliverables.map((d) => (
              <Chip key={d} tone="white">
                {d}
              </Chip>
            ))}
          </div>
        </div>
        <div className="clay-panel p-5">
          <p className="text-sm font-extrabold text-mauve">خطوات التنفيذ المقترحة</p>
          <ol className="mt-3 space-y-2.5">
            {skill.steps.map((s, i) => (
              <li key={i} className="flex gap-2.5 text-sm leading-7 text-deep">
                <span className="clay-icon grid h-6 w-6 shrink-0 place-items-center rounded-lg text-xs font-bold">
                  <span className="relative z-10">{i + 1}</span>
                </span>
                <InlineText text={s} />
              </li>
            ))}
          </ol>
          {skill.rubric.length > 0 && (
            <>
              <p className="mt-5 text-sm font-extrabold text-mauve">معايير التقييم</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skill.rubric.map((r) => (
                  <Chip key={r} tone="lilac">
                    <Star size={12} /> {r}
                  </Chip>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {sent ? (
        <div className="clay-panel flex flex-col items-center gap-3 p-8 text-center">
          <ClayIcon icon={CheckCircle2} size="lg" />
          <p className="font-display text-xl font-semibold text-deep">تم تسليم عملكِ الإثرائي بنجاح 🚀</p>
          <p className="max-w-md text-sm leading-7 text-plum/80">سيظهر عملكِ في لوحة المعلمة للتقييم والتوثيق ضمن شواهد نواتج التعلم.</p>
          <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => setSent(false)}>
            إرسال نسخة محدّثة
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="clay-panel space-y-5 p-5 sm:p-6">
          <h4 className="flex items-center gap-2 font-display text-lg font-semibold text-deep">
            <ClayIcon icon={Send} size="xs" /> تسليم العمل الإثرائي
          </h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-bold text-plum">نوع العمل</span>
              <select className="clay-input" value={workType} onChange={(e) => setWorkType(e.target.value)}>
                {deliverables.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
                <option value="أخرى">أخرى</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-bold text-plum">رابط العمل (Drive / OneDrive / Canva / CodePen...)</span>
              <input
                dir="ltr"
                inputMode="url"
                className="clay-input text-left"
                placeholder="https://"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-2 block text-sm font-bold text-plum">وصف العمل أو لصق الكود / السيناريو</span>
            <textarea
              rows={5}
              className="clay-input leading-7"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="صفي فكرة عملكِ وما أنجزتِه، أو الصقي الكود/السيناريو هنا..."
            />
          </label>
          {skill.questions.map((q, i) => (
            <label key={i} className="block">
              <span className="mb-2 block text-sm font-bold text-plum">
                سؤال تطبيقي {i + 1}: <span className="font-medium text-deep">{q}</span>
              </span>
              <textarea
                rows={3}
                className="clay-input leading-7"
                value={answers[i]}
                onChange={(e) => {
                  const v = e.target.value;
                  setAnswers((prev) => prev.map((x, k) => (k === i ? v : x)));
                }}
              />
            </label>
          ))}
          {skill.rubric.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-bold text-plum">التقييم الذاتي وفق معايير التقييم</p>
              <div className="space-y-2">
                {skill.rubric.map((r, i) => (
                  <div key={r} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 ring-1 ring-lilac/60">
                    <span className="text-sm font-bold text-deep">{r}</span>
                    <div className="flex flex-wrap gap-1">
                      {RUBRIC_LEVELS.map((lv, k) => (
                        <button
                          key={lv}
                          type="button"
                          onClick={() => setRubric((prev) => prev.map((x, idx) => (idx === i ? k + 1 : x)))}
                          className={cn(
                            "rounded-lg px-2.5 py-1 text-xs font-bold transition",
                            rubric[i] === k + 1 ? "bg-orchid text-blush shadow" : "bg-lilac-100 text-plum hover:bg-lilac-200",
                          )}
                        >
                          {lv}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-7 text-plum">
            <input type="checkbox" className="mt-1.5 h-4 w-4 accent-orchid" checked={own} onChange={(e) => setOwn(e.target.checked)} />
            أؤكد أن هذا العمل من إنتاجي، وأنني التزمتُ بحقوق الملكية الفكرية وذكرتُ المصادر.
          </label>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">{error}</p>}
          <button type="submit" className="clay-btn" disabled={busy}>
            {busy ? <Spinner /> : <Send size={18} />} تسليم العمل
          </button>
        </form>
      )}
    </div>
  );
}
