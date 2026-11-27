"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Layers, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { adminCall, errorMessage } from "@/lib/client";
import {
  UNIT_ICONS,
  WIDGETS,
  WIDGET_LABELS,
  cn,
  uid,
  unitIcon,
  unitOrdinal,
  type BasicSkill,
  type EnrichSkill,
  type MCQ,
  type MatchPair,
  type Unit,
  type WidgetKind,
} from "@/lib/shared";
import { Chip, EmptyState, Spinner, useConfirm } from "../ui";

const blankMcq = (): MCQ => ({ id: uid("q"), q: "", options: ["", "", "", ""], answer: 0 });
const blankBasic = (): BasicSkill => ({
  id: uid("b"),
  title: "مهارة أساسية جديدة",
  outcome: "",
  explanation: "",
  keyPoints: [],
  example: "",
  widget: "none",
  widgetCode: "",
  matching: [],
  activities: [],
  diagnostic: [blankMcq()],
  check: [blankMcq()],
});
const blankEnrich = (): EnrichSkill => ({
  id: uid("e"),
  title: "مهارة إثرائية جديدة",
  outcome: "",
  description: "",
  task: "",
  deliverables: ["رابط مشروع", "عرض تقديمي", "إنفوجرافيك"],
  steps: [],
  questions: [""],
  rubric: ["جودة المحتوى ودقته", "الإبداع والابتكار", "وضوح العرض والتنظيم"],
});
const blankUnit = (n: number): Unit => ({
  id: uid("u"),
  sortOrder: n,
  title: "وحدة جديدة",
  description: "",
  icon: "computer",
  basicSkills: [blankBasic()],
  enrichSkills: [blankEnrich()],
});

function move<T>(list: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= list.length) return list;
  const copy = [...list];
  [copy[i], copy[j]] = [copy[j], copy[i]];
  return copy;
}

/* ------------------------------ حقول مساعدة ------------------------------ */

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-plum">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-mauve">{hint}</span>}
    </label>
  );
}

function LinesInput({ value, onChange, rows = 3, placeholder }: { value: string[]; onChange: (v: string[]) => void; rows?: number; placeholder?: string }) {
  return (
    <textarea className="clay-input leading-7" rows={rows} value={value.join("\n")} placeholder={placeholder} onChange={(e) => onChange(e.target.value.split("\n"))} />
  );
}

function PairsInput({ value, onChange }: { value: MatchPair[]; onChange: (v: MatchPair[]) => void }) {
  const [text, setText] = useState(() => value.map((p) => `${p.a} | ${p.b}`).join("\n"));
  return (
    <textarea
      className="clay-input leading-7"
      rows={4}
      value={text}
      placeholder={"مثال:\nDNS | ترجمة اسم الموقع إلى عنوان IP"}
      onChange={(e) => {
        setText(e.target.value);
        onChange(
          e.target.value
            .split("\n")
            .map((l) => {
              const [a, ...rest] = l.split("|");
              return { a: (a ?? "").trim(), b: rest.join("|").trim() };
            })
            .filter((p) => p.a || p.b),
        );
      }}
    />
  );
}

function IconBtn({ onClick, title, danger, children }: { onClick: () => void; title: string; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg transition", danger ? "bg-rose-50 text-rose-700 hover:bg-rose-100" : "bg-lilac-100 text-plum hover:bg-lilac-200")}
    >
      {children}
    </button>
  );
}

function McqListEditor({ title, hint, value, onChange }: { title: string; hint?: string; value: MCQ[]; onChange: (v: MCQ[]) => void }) {
  const update = (i: number, patch: Partial<MCQ>) => onChange(value.map((q, k) => (k === i ? { ...q, ...patch } : q)));
  return (
    <div className="space-y-3 rounded-2xl bg-lilac-50 p-3 ring-1 ring-lilac/50">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-plum">
          {title} <span className="text-xs font-bold text-mauve">({value.length})</span>
        </p>
        <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => onChange([...value, blankMcq()])}>
          <Plus size={14} /> سؤال
        </button>
      </div>
      {hint && <p className="text-[11px] text-mauve">{hint}</p>}
      {value.map((q, i) => (
        <div key={q.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-lilac/60">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-lilac-100 text-xs font-extrabold text-plum">{i + 1}</span>
            <input className="clay-input py-2" value={q.q} placeholder="نص السؤال" onChange={(e) => update(i, { q: e.target.value })} />
            <IconBtn danger title="حذف السؤال" onClick={() => onChange(value.filter((_, k) => k !== i))}>
              <Trash2 size={14} />
            </IconBtn>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options.map((o, oi) => (
              <label
                key={oi}
                className={cn("flex items-center gap-2 rounded-xl border px-2.5 py-1.5", q.answer === oi ? "border-emerald-300 bg-emerald-50" : "border-lilac/60")}
              >
                <input type="radio" name={`ans-${q.id}`} className="accent-orchid" checked={q.answer === oi} onChange={() => update(i, { answer: oi })} title="الإجابة الصحيحة" />
                <input
                  className="w-full bg-transparent py-1 text-sm outline-none"
                  dir="auto"
                  value={o}
                  placeholder={`الخيار ${oi + 1}`}
                  onChange={(e) => update(i, { options: q.options.map((x, k) => (k === oi ? e.target.value : x)) })}
                />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-mauve">حدّدي الإجابة الصحيحة بالدائرة بجانب الخيار.</p>
            <div className="flex gap-1.5">
              {q.options.length < 6 && (
                <button type="button" className="text-[11px] font-bold text-plum hover:underline" onClick={() => update(i, { options: [...q.options, ""] })}>
                  + خيار
                </button>
              )}
              {q.options.length > 2 && (
                <button
                  type="button"
                  className="text-[11px] font-bold text-rose-700 hover:underline"
                  onClick={() => update(i, { options: q.options.slice(0, -1), answer: Math.min(q.answer, q.options.length - 2) })}
                >
                  − خيار
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Collapsible({
  index,
  title,
  meta,
  tone,
  onMove,
  onRemove,
  children,
}: {
  index: number;
  title: string;
  meta: string;
  tone: "basic" | "enrich";
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { confirm, dialog } = useConfirm();
  return (
    <div className="clay-panel overflow-hidden">
      {dialog}
      <div className="flex items-center gap-2 p-3 sm:p-4">
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex min-w-0 flex-1 items-center gap-3 text-right">
          <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl font-extrabold", tone === "basic" ? "bg-mauve/15 text-plum" : "bg-orchid text-blush")}>
            {index + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold text-deep">{title || "بدون عنوان"}</span>
            <span className="block text-[11px] font-medium text-mauve">{meta}</span>
          </span>
          <ChevronDown size={18} className={cn("shrink-0 text-mauve transition", open && "rotate-180")} />
        </button>
        <IconBtn title="تحريك للأعلى" onClick={() => onMove(-1)}>
          <ArrowUp size={14} />
        </IconBtn>
        <IconBtn title="تحريك للأسفل" onClick={() => onMove(1)}>
          <ArrowDown size={14} />
        </IconBtn>
        <IconBtn
          danger
          title="حذف"
          onClick={async () => {
            const ok = await confirm({
              title: "حذف المهارة",
              message: `سيتم حذف «${title || "هذه المهارة"}» من الوحدة (يمكنكِ التراجع قبل الحفظ).`,
              confirmLabel: "حذف",
              danger: true,
            });
            if (ok) onRemove();
          }}
        >
          <Trash2 size={14} />
        </IconBtn>
      </div>
      {open && <div className="grid gap-4 border-t border-lilac/50 bg-white/50 p-4 sm:p-5">{children}</div>}
    </div>
  );
}

/* -------------------------------- المحرر -------------------------------- */

export function UnitsEditor({ units, onSaved }: { units: Unit[]; onSaved: (u: Unit[]) => void }) {
  const [draft, setDraft] = useState<Unit[]>(() => structuredClone(units));
  const [sel, setSel] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<"" | "save" | "reset">("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const index = Math.min(sel, Math.max(0, draft.length - 1));
  const unit = draft[index];

  function change(next: Unit[]) {
    setDraft(next);
    setDirty(true);
    setMsg(null);
  }
  const patchUnit = (patch: Partial<Unit>) => change(draft.map((u, i) => (i === index ? { ...u, ...patch } : u)));
  const patchBasic = (si: number, patch: Partial<BasicSkill>) =>
    patchUnit({ basicSkills: unit.basicSkills.map((s, k) => (k === si ? { ...s, ...patch } : s)) });
  const patchEnrich = (si: number, patch: Partial<EnrichSkill>) =>
    patchUnit({ enrichSkills: unit.enrichSkills.map((s, k) => (k === si ? { ...s, ...patch } : s)) });

  const { confirm, dialog } = useConfirm();

  async function saveAll() {
    setBusy("save");
    setMsg(null);
    try {
      const res = await adminCall<{ units: Unit[] }>("save-units", { units: draft });
      setDraft(structuredClone(res.units));
      setDirty(false);
      onSaved(res.units);
      setMsg({ ok: true, text: "تم حفظ الوحدات والمهارات بنجاح ✓ وستظهر للطالبات فوراً." });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  async function resetDefaults() {
    const ok = await confirm({
      title: "استعادة المحتوى الافتراضي",
      message: "سيتم استبدال جميع الوحدات والمهارات الحالية بالمحتوى الافتراضي لمنهج التقنية الرقمية. هل أنتِ متأكدة؟",
      confirmLabel: "نعم، استعادة",
      danger: true,
    });
    if (!ok) return;
    setBusy("reset");
    try {
      const res = await adminCall<{ units: Unit[] }>("reset-units");
      setDraft(structuredClone(res.units));
      setSel(0);
      setDirty(false);
      onSaved(res.units);
      setMsg({ ok: true, text: "تمت استعادة المحتوى الافتراضي ✓" });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-5 pb-24">
      {dialog}
      <div className="clay-card flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-sm leading-7 text-plum/80">
          عدّلي أسماء الوحدات ونصوص المهارات الأساسية (العلاجية) والإثرائية وأسئلة الاختبارات بسهولة، ثم اضغطي «حفظ جميع التغييرات».
        </p>
        <button type="button" className="clay-btn-soft clay-btn-sm" onClick={resetDefaults} disabled={busy !== ""}>
          {busy === "reset" ? <Spinner /> : <RotateCcw size={15} />} استعادة المحتوى الافتراضي
        </button>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[280px_1fr]">
        <aside className="clay-card space-y-2 p-3 lg:sticky lg:top-24">
          {draft.map((u, i) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setSel(i)}
              className={cn("flex w-full items-center gap-3 rounded-2xl p-2.5 text-right transition", i === index ? "bg-orchid text-blush shadow" : "hover:bg-lilac-100")}
            >
              <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-white">
                <Image src={unitIcon(u.icon).src} alt="" fill sizes="44px" className="object-contain" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] opacity-75">{unitOrdinal(i)}</span>
                <span className="block truncate text-sm font-bold">{u.title || "وحدة بدون عنوان"}</span>
              </span>
            </button>
          ))}
          <button
            type="button"
            className="clay-btn-soft clay-btn-sm w-full"
            onClick={() => {
              change([...draft, blankUnit(draft.length)]);
              setSel(draft.length);
            }}
          >
            <Plus size={15} /> إضافة وحدة
          </button>
        </aside>

        {!unit ? (
          <EmptyState icon={Layers} title="لا توجد وحدات" text="أضيفي وحدة جديدة للبدء." />
        ) : (
          <div className="space-y-5">
            <div className="clay-card space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Chip tone="plum">{unitOrdinal(index)}</Chip>
                <div className="flex gap-1.5">
                  <IconBtn
                    title="تقديم الوحدة"
                    onClick={() => {
                      change(move(draft, index, -1));
                      setSel(Math.max(0, index - 1));
                    }}
                  >
                    <ArrowUp size={14} />
                  </IconBtn>
                  <IconBtn
                    title="تأخير الوحدة"
                    onClick={() => {
                      change(move(draft, index, 1));
                      setSel(Math.min(draft.length - 1, index + 1));
                    }}
                  >
                    <ArrowDown size={14} />
                  </IconBtn>
                  <IconBtn
                    danger
                    title="حذف الوحدة"
                    onClick={async () => {
                      const ok = await confirm({
                        title: "حذف الوحدة",
                        message: `سيتم حذف «${unit.title}» بجميع مهاراتها (يمكنكِ التراجع قبل الحفظ).`,
                        confirmLabel: "حذف الوحدة",
                        danger: true,
                      });
                      if (!ok) return;
                      change(draft.filter((_, i) => i !== index));
                      setSel(Math.max(0, index - 1));
                    }}
                  >
                    <Trash2 size={14} />
                  </IconBtn>
                </div>
              </div>
              <Field label="اسم الوحدة">
                <input className="clay-input" value={unit.title} onChange={(e) => patchUnit({ title: e.target.value })} />
              </Field>
              <Field label="وصف الوحدة">
                <textarea className="clay-input leading-7" rows={2} value={unit.description} onChange={(e) => patchUnit({ description: e.target.value })} />
              </Field>
              <div>
                <p className="mb-2 text-sm font-bold text-plum">الأيقونة المجسّمة للوحدة</p>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {Object.entries(UNIT_ICONS).map(([key, ic]) => (
                    <button
                      key={key}
                      type="button"
                      title={ic.label}
                      onClick={() => patchUnit({ icon: key })}
                      className={cn("relative aspect-square overflow-hidden rounded-2xl bg-white ring-2 transition", unit.icon === key ? "ring-orchid" : "ring-transparent hover:ring-lilac")}
                    >
                      <Image src={ic.src} alt={ic.label} fill sizes="80px" className="object-contain p-1" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="clay-card space-y-3 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-deep">المهارات الأساسية (المسار العلاجي)</h3>
                <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => patchUnit({ basicSkills: [...unit.basicSkills, blankBasic()] })}>
                  <Plus size={14} /> مهارة أساسية
                </button>
              </div>
              {unit.basicSkills.map((s, si) => (
                <Collapsible
                  key={s.id}
                  index={si}
                  tone="basic"
                  title={s.title}
                  meta={`${s.diagnostic.length} أسئلة قبلي/بعدي • ${s.check.length} أسئلة علاجية • ${s.activities.filter(Boolean).length} أنشطة`}
                  onMove={(d) => patchUnit({ basicSkills: move(unit.basicSkills, si, d) })}
                  onRemove={() => patchUnit({ basicSkills: unit.basicSkills.filter((_, k) => k !== si) })}
                >
                  <Field label="عنوان المهارة">
                    <input className="clay-input" value={s.title} onChange={(e) => patchBasic(si, { title: e.target.value })} />
                  </Field>
                  <Field label="ناتج التعلم">
                    <input className="clay-input" value={s.outcome} onChange={(e) => patchBasic(si, { outcome: e.target.value })} />
                  </Field>
                  <Field label="الشرح المبسّط" hint="افصلي الفقرات بسطر فارغ، وابدئي النقاط بـ • أو بأرقام (1. 2. ...)">
                    <textarea className="clay-input leading-7" rows={7} value={s.explanation} onChange={(e) => patchBasic(si, { explanation: e.target.value })} />
                  </Field>
                  <Field label="نقاط أساسية (كل سطر نقطة)">
                    <LinesInput value={s.keyPoints} onChange={(v) => patchBasic(si, { keyPoints: v })} rows={4} />
                  </Field>
                  <Field label="مثال توضيحي (اختياري)">
                    <textarea dir="auto" className="clay-input font-mono text-sm leading-7" rows={4} value={s.example} onChange={(e) => patchBasic(si, { example: e.target.value })} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="النشاط التفاعلي">
                      <select className="clay-input" value={s.widget} onChange={(e) => patchBasic(si, { widget: e.target.value as WidgetKind })}>
                        {WIDGETS.map((w) => (
                          <option key={w} value={w}>
                            {WIDGET_LABELS[w]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {s.widget === "html" && (
                      <Field label="كود البداية لمحرر HTML">
                        <textarea dir="ltr" className="clay-input font-mono text-xs leading-6" rows={5} value={s.widgetCode} onChange={(e) => patchBasic(si, { widgetCode: e.target.value })} />
                      </Field>
                    )}
                  </div>
                  <Field label="نشاط المطابقة (كل سطر: العنصر | ما يطابقه)">
                    <PairsInput key={s.id} value={s.matching} onChange={(v) => patchBasic(si, { matching: v })} />
                  </Field>
                  <Field label="الأنشطة والتطبيقات العملية القصيرة (كل سطر نشاط)">
                    <LinesInput value={s.activities} onChange={(v) => patchBasic(si, { activities: v })} rows={4} />
                  </Field>
                  <McqListEditor
                    title="أسئلة الاختبار القبلي/البعدي"
                    hint="تُجمع أسئلة جميع المهارات الأساسية لتكوين الاختبار القبلي والبعدي للوحدة وتحليل الإتقان لكل مهارة."
                    value={s.diagnostic}
                    onChange={(v) => patchBasic(si, { diagnostic: v })}
                  />
                  <McqListEditor title="أسئلة الاختبار العلاجي القصير" value={s.check} onChange={(v) => patchBasic(si, { check: v })} />
                </Collapsible>
              ))}
            </div>

            <div className="clay-card space-y-3 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-deep">المهارات الإثرائية (المسار الإثرائي)</h3>
                <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => patchUnit({ enrichSkills: [...unit.enrichSkills, blankEnrich()] })}>
                  <Plus size={14} /> مهارة إثرائية
                </button>
              </div>
              {unit.enrichSkills.map((s, si) => (
                <Collapsible
                  key={s.id}
                  index={si}
                  tone="enrich"
                  title={s.title}
                  meta={`${s.questions.filter(Boolean).length} أسئلة تطبيقية • ${s.rubric.filter(Boolean).length} معايير تقييم`}
                  onMove={(d) => patchUnit({ enrichSkills: move(unit.enrichSkills, si, d) })}
                  onRemove={() => patchUnit({ enrichSkills: unit.enrichSkills.filter((_, k) => k !== si) })}
                >
                  <Field label="عنوان المهارة الإثرائية">
                    <input className="clay-input" value={s.title} onChange={(e) => patchEnrich(si, { title: e.target.value })} />
                  </Field>
                  <Field label="ناتج التعلم">
                    <input className="clay-input" value={s.outcome} onChange={(e) => patchEnrich(si, { outcome: e.target.value })} />
                  </Field>
                  <Field label="وصف مختصر">
                    <textarea className="clay-input leading-7" rows={2} value={s.description} onChange={(e) => patchEnrich(si, { description: e.target.value })} />
                  </Field>
                  <Field label="المهمة / المشروع المطلوب">
                    <textarea className="clay-input leading-7" rows={4} value={s.task} onChange={(e) => patchEnrich(si, { task: e.target.value })} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="أنواع الأعمال المقبولة (كل سطر نوع)">
                      <LinesInput value={s.deliverables} onChange={(v) => patchEnrich(si, { deliverables: v })} />
                    </Field>
                    <Field label="معايير التقييم (كل سطر معيار)">
                      <LinesInput value={s.rubric} onChange={(v) => patchEnrich(si, { rubric: v })} />
                    </Field>
                  </div>
                  <Field label="خطوات التنفيذ المقترحة (كل سطر خطوة)">
                    <LinesInput value={s.steps} onChange={(v) => patchEnrich(si, { steps: v })} rows={4} />
                  </Field>
                  <Field label="الأسئلة التطبيقية (كل سطر سؤال)">
                    <LinesInput value={s.questions} onChange={(v) => patchEnrich(si, { questions: v })} />
                  </Field>
                </Collapsible>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-lilac/60 bg-blush/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="text-sm font-bold">
            {msg ? (
              <span className={msg.ok ? "text-emerald-700" : "text-rose-700"}>{msg.text}</span>
            ) : dirty ? (
              <span className="text-amber-700">لديكِ تغييرات غير محفوظة</span>
            ) : (
              <span className="text-mauve">جميع التغييرات محفوظة</span>
            )}
          </div>
          <div className="flex gap-2">
            {dirty && (
              <button
                type="button"
                className="clay-btn-soft clay-btn-sm"
                onClick={() => {
                  setDraft(structuredClone(units));
                  setDirty(false);
                  setMsg(null);
                }}
              >
                تراجع
              </button>
            )}
            <button type="button" className="clay-btn clay-btn-sm" onClick={saveAll} disabled={!dirty || busy !== ""}>
              {busy === "save" ? <Spinner /> : <Save size={15} />} حفظ جميع التغييرات
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
