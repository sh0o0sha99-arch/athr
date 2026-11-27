"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, RotateCcw, Send, X } from "lucide-react";
import { cn, pct, shuffle, type AnswerItem, type MCQ } from "@/lib/shared";
import { ProgressBar } from "../ui";

export type QuizQuestion = MCQ & { skillId?: string; skillTitle?: string };
export type QuizItem = { question: QuizQuestion; chosen: number; correct: boolean };
export type QuizResult = { correct: number; total: number; percent: number; items: QuizItem[]; answers: AnswerItem[] };

type Prepared = QuizQuestion & { order: number[] };
const LETTERS = ["أ", "ب", "ج", "د", "هـ", "و"];

/* عرض الوسوم البرمجية داخل النص العربي بشكل صحيح (اتجاه LTR) */
const CODE_RE = /(<\/?[!a-zA-Z][^<>\n]*>|\b[a-zA-Z-]+="[^"\n]*")/g;

export function InlineText({ text }: { text: string }) {
  const parts = text.split(CODE_RE);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <code key={i} dir="ltr" className="mx-0.5 inline-block rounded-md bg-lilac-100 px-1.5 py-0 font-mono text-[0.86em] text-plum ring-1 ring-lilac/60">
            {p}
          </code>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function QuizRunner({
  questions,
  shuffleItems = true,
  reveal = true,
  title,
  subtitle,
  submitLabel = "إرسال الإجابات",
  onSubmit,
  onRetry,
  bare = false,
}: {
  questions: QuizQuestion[];
  shuffleItems?: boolean;
  reveal?: boolean;
  title?: string;
  subtitle?: string;
  submitLabel?: string;
  onSubmit: (r: QuizResult) => void;
  onRetry?: () => void;
  bare?: boolean;
}) {
  const [prepared] = useState<Prepared[]>(() => {
    const list = shuffleItems ? shuffle(questions) : questions;
    return list.map((q) => ({
      ...q,
      order: shuffleItems ? shuffle(q.options.map((_, i) => i)) : q.options.map((_, i) => i),
    }));
  });
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<(number | null)[]>(() => prepared.map(() => null));
  const [result, setResult] = useState<QuizResult | null>(null);

  const total = prepared.length;
  const wrap = bare ? "" : "clay-card p-5 sm:p-7";

  if (total === 0) {
    return <div className={cn(wrap, "text-center text-plum/70")}>لا توجد أسئلة متاحة حالياً.</div>;
  }

  if (result) {
    if (!reveal) return null;
    return <QuizReview result={result} onRetry={onRetry} bare={bare} />;
  }

  const answered = picked.filter((p) => p !== null).length;
  const q = prepared[idx];

  function choose(orig: number) {
    const from = idx;
    setPicked((prev) => prev.map((v, i) => (i === from ? orig : v)));
    if (from < total - 1) {
      setTimeout(() => setIdx((i) => (i === from ? Math.min(total - 1, from + 1) : i)), 280);
    }
  }

  function finish() {
    const items: QuizItem[] = prepared.map((p, i) => ({
      question: p,
      chosen: picked[i] ?? -1,
      correct: picked[i] === p.answer,
    }));
    const correct = items.filter((it) => it.correct).length;
    const res: QuizResult = {
      correct,
      total,
      percent: pct(correct, total),
      items,
      answers: items.map((it) => ({
        q: it.question.q,
        a: it.question.options[it.chosen] ?? "—",
        correct: it.correct,
        expected: it.question.options[it.question.answer],
      })),
    };
    setResult(res);
    onSubmit(res);
  }

  return (
    <div className={wrap}>
      {(title || subtitle) && (
        <div className="mb-5">
          {title && <h3 className="font-display text-xl font-semibold text-deep">{title}</h3>}
          {subtitle && <p className="mt-1 text-sm leading-7 text-plum/75">{subtitle}</p>}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 text-sm font-bold text-mauve">
        <span>
          السؤال {idx + 1} من {total}
        </span>
        <span>
          أُجيب عن {answered} / {total}
        </span>
      </div>
      <ProgressBar value={pct(answered, total)} className="mt-2" />

      <div className="mt-4 flex flex-wrap gap-1.5">
        {prepared.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setIdx(i)}
            aria-label={`السؤال ${i + 1}`}
            className={cn(
              "grid h-8 w-8 place-items-center rounded-xl text-xs font-extrabold transition",
              i === idx ? "ring-2 ring-orchid ring-offset-2 ring-offset-white" : "",
              picked[i] !== null ? "bg-orchid text-blush" : "bg-lilac-100 text-plum hover:bg-lilac-200",
            )}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <div key={idx} className="animate-fade-up mt-6">
        {q.skillTitle && <p className="mb-2 text-xs font-extrabold text-mauve">المهارة: {q.skillTitle}</p>}
        <p className="font-display text-xl font-semibold leading-9 text-deep">
          <InlineText text={q.q} />
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {q.order.map((orig, di) => {
            const selected = picked[idx] === orig;
            return (
              <button
                key={orig}
                type="button"
                onClick={() => choose(orig)}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border-2 p-3.5 text-right transition",
                  selected
                    ? "border-orchid bg-lilac-100 shadow-[0_12px_24px_-16px_rgba(79,56,65,0.7)]"
                    : "border-lilac/60 bg-white hover:-translate-y-0.5 hover:border-mauve",
                )}
              >
                <span
                  className={cn(
                    "grid h-9 w-9 shrink-0 place-items-center rounded-xl font-extrabold",
                    selected ? "clay-icon" : "bg-lilac-100 text-plum",
                  )}
                >
                  <span className="relative z-10">{LETTERS[di] ?? di + 1}</span>
                </span>
                <span dir="auto" className="flex-1 font-medium text-deep">
                  {q.options[orig]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="clay-btn-soft clay-btn-sm"
          disabled={idx === 0}
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
        >
          <ArrowRight size={16} /> السابق
        </button>
        {answered === total ? (
          <button type="button" className="clay-btn" onClick={finish}>
            <Send size={18} /> {submitLabel}
          </button>
        ) : (
          <span className="text-xs font-bold text-mauve">أجيبي عن جميع الأسئلة لتفعيل الإرسال</span>
        )}
        <button
          type="button"
          className="clay-btn-soft clay-btn-sm"
          disabled={idx === total - 1}
          onClick={() => setIdx((i) => Math.min(total - 1, i + 1))}
        >
          التالي <ArrowLeft size={16} />
        </button>
      </div>
    </div>
  );
}

export function QuizReview({ result, onRetry, bare = false }: { result: QuizResult; onRetry?: () => void; bare?: boolean }) {
  return (
    <div className={bare ? "" : "clay-card p-5 sm:p-7"}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-mauve">نتيجتكِ</p>
          <p className="font-display text-3xl font-semibold text-deep">
            {result.correct} من {result.total} <span className="text-xl text-mauve">({result.percent}%)</span>
          </p>
        </div>
        {onRetry && (
          <button type="button" className="clay-btn-soft clay-btn-sm" onClick={onRetry}>
            <RotateCcw size={16} /> إعادة المحاولة
          </button>
        )}
      </div>
      <ol className="mt-5 space-y-3">
        {result.items.map((it, i) => (
          <li
            key={it.question.id + i}
            className={cn("rounded-2xl border p-4", it.correct ? "border-emerald-200 bg-emerald-50/70" : "border-rose-200 bg-rose-50/70")}
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full",
                  it.correct ? "bg-emerald-600 text-white" : "bg-rose-600 text-white",
                )}
              >
                {it.correct ? <CheckCircle2 size={16} /> : <X size={16} />}
              </span>
              <div className="space-y-1">
                <p className="font-bold leading-7 text-deep">
                  {i + 1}. <InlineText text={it.question.q} />
                </p>
                <p className="text-sm text-plum/85">
                  إجابتكِ: <span dir="auto" className="font-bold">{it.question.options[it.chosen] ?? "—"}</span>
                </p>
                {!it.correct && (
                  <p className="text-sm text-emerald-800">
                    الإجابة الصحيحة: <span dir="auto" className="font-bold">{it.question.options[it.question.answer]}</span>
                  </p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
