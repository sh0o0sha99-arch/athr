"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  BookOpen,
  ClipboardList,
  Code2,
  GraduationCap,
  Layers,
  LifeBuoy,
  Lightbulb,
  Check,
  Copy,
  ListChecks,
  LogIn,
  PenTool,
  Puzzle,
  RefreshCw,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  UserRound,
  WifiOff,
} from "lucide-react";
import { Chip, ClayIcon, CountUp, EmptyState, ProgressBar, SectionTitle, type ChipTone } from "../ui";
import { Logo } from "../brand";
import {
  getGuardianCode,
  loadJourneys,
  pendingOutboxCount,
  retryNow,
  startOutboxWatcher,
  useStudent,
  type Journey,
  type Student,
  type SyncState,
} from "@/lib/client";
import {
  GRADE_NAME,
  PATH_LABELS,
  SUBJECT_NAME,
  cn,
  feedbackFor,
  normalizeName,
  relativeGain,
  signed,
  unitIcon,
  unitOrdinal,
  type PathKind,
  type PublicSettings,
  type Unit,
} from "@/lib/shared";

export function HomeExperience({ units, settings }: { units: Unit[]; settings: PublicSettings }) {
  const { student, ready, save } = useStudent();
  const [journeys, setJourneys] = useState<Record<string, Journey>>({});

  useEffect(() => {
    setJourneys(student ? loadJourneys(student) : {});
  }, [student]);

  const basicCount = units.reduce((a, u) => a + u.basicSkills.length, 0);
  const enrichCount = units.reduce((a, u) => a + u.enrichSkills.length, 0);

  return (
    <>
      <Hero unitsCount={units.length} basicCount={basicCount} enrichCount={enrichCount} />
      <SyncBanner />
      <StudentGate student={student} ready={ready} sections={settings.sections} onSave={save} units={units} journeys={journeys} />
      {student && settings.parentAccess && <ParentLinkCard student={student} />}
      <HowItWorks />
      <UnitsGrid units={units} journeys={journeys} />
      <PathsShowcase />
      <ImpactBoard units={units} journeys={journeys} student={student} ready={ready} />
    </>
  );
}

/* ----------------------------------- Hero ---------------------------------- */

function FloatChip({ className, icon, text, delay }: { className: string; icon: LucideIcon; text: string; delay: string }) {
  return (
    <div
      className={cn(
        "absolute hidden animate-float items-center gap-2 rounded-2xl bg-white/90 px-3 py-2 text-sm font-bold text-plum shadow-[0_16px_30px_-16px_rgba(79,56,65,0.55)] ring-1 ring-lilac/70 backdrop-blur sm:flex",
        className,
      )}
      style={{ animationDelay: delay }}
    >
      <ClayIcon icon={icon} size="xs" tone="lilac" />
      {text}
    </div>
  );
}

function Hero({ unitsCount, basicCount, enrichCount }: { unitsCount: number; basicCount: number; enrichCount: number }) {
  const stats = [
    { v: unitsCount, l: "وحدات دراسية" },
    { v: basicCount, l: "مهارة أساسية" },
    { v: enrichCount, l: "مهارة إثرائية" },
  ];
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-4 pt-10 md:pt-14 lg:grid-cols-[1.05fr_1fr]">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/85 px-4 py-1.5 text-sm font-bold text-plum shadow-sm ring-1 ring-lilac">
            <Sparkles size={16} className="text-mauve" />
            منصة تفاعلية • {SUBJECT_NAME} — {GRADE_NAME}
          </span>
          <div className="mt-7 md:hidden">
            <Logo size="lg" />
          </div>
          <div className="mt-8 hidden md:block">
            <Logo size="xl" />
          </div>
          <h1 className="mt-7 font-display text-3xl font-semibold leading-[1.4] text-deep md:text-[2.55rem]">
            أثرٌ يُقاس.. وتعلّمٌ يُبنى <span className="text-mauve">خطوةً بخطوة</span>
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-9 text-plum/80">
            منصة لتحليل نواتج التعلم وتنفيذ الخطط العلاجية والإثرائية لكل وحدة من وحدات {SUBJECT_NAME}، مع قياس فوري ومشجّع لأثر التحسين قبل
            التطبيق وبعده، وإشعار ولي الأمر بالنتيجة وأثر التحسن عند دخوله إلى بوابة المتابعة الخاصة بابنته.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#start" className="clay-btn">
              <GraduationCap size={20} /> ابدئي رحلتكِ الآن
            </a>
            <a href="#paths" className="clay-btn-soft">
              <Layers size={18} /> تعرّفي على المسارات
            </a>
          </div>
          <div className="mt-9 grid max-w-lg grid-cols-3 gap-3">
            {stats.map((s) => (
              <div key={s.l} className="clay-card px-3 py-4 text-center">
                <div className="font-display text-3xl font-semibold text-deep">
                  <CountUp value={s.v} />
                </div>
                <div className="mt-1 text-xs font-bold text-mauve">{s.l}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative">
          <div className="absolute inset-4 rounded-[3rem] bg-[radial-gradient(circle_at_50%_42%,#ffffff,#f1eaf8_55%,transparent_75%)]" />
          <div className="relative aspect-[3/2] w-full">
            <Image
              src="/images/hero.jpg"
              alt="رسم ثلاثي الأبعاد لحاسب محمول ومؤشرات تعلم وتحسّن"
              fill
              priority
              sizes="(min-width: 1024px) 48vw, 100vw"
              className="object-contain mix-blend-multiply soft-edge"
            />
          </div>
          <FloatChip className="right-0 top-4" icon={ClipboardList} text="اختبار قبلي تشخيصي" delay="0s" />
          <FloatChip className="left-0 top-[38%]" icon={LifeBuoy} text="خطة علاجية" delay="1.2s" />
          <FloatChip className="bottom-6 right-8" icon={Rocket} text="مشروع إثرائي" delay="2.2s" />
          <div className="absolute -bottom-2 left-6 hidden animate-float items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-[0_18px_34px_-16px_rgba(79,56,65,0.6)] ring-1 ring-lilac/70 sm:flex" style={{ animationDelay: "1.6s" }}>
            <ClayIcon icon={TrendingUp} size="sm" />
            <div>
              <p className="text-xs font-bold text-mauve">قياس الأثر</p>
              <p className="font-display text-xl font-semibold text-deep">+32% تحسّن</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------- بيانات الطالبة ------------------------------ */

export function StudentForm({ sections, onSubmit }: { sections: string[]; onSubmit: (s: Student) => void }) {
  const [name, setName] = useState("");
  const [section, setSection] = useState(sections[0] ?? "");
  const [error, setError] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = normalizeName(name);
    if (n.length < 3) {
      setError("يرجى كتابة اسمكِ (ثلاثة أحرف على الأقل)");
      return;
    }
    if (n.split(" ").length < 2) {
      setError("يرجى كتابة اسمكِ الثنائي أو الثلاثي");
      return;
    }
    if (!section) {
      setError("يرجى اختيار الشعبة");
      return;
    }
    onSubmit({ name: n, section });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-plum">اسم الطالبة</span>
        <input className="clay-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="اكتبي اسمكِ الثلاثي" maxLength={80} />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-plum">الصف / الشعبة</span>
        <select className="clay-input" value={section} onChange={(e) => setSection(e.target.value)}>
          {sections.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="clay-btn h-[50px]">
        <LogIn size={18} /> دخول المنصة
      </button>
      {error && <p className="text-sm font-medium text-rose-700 sm:col-span-3">{error}</p>}
    </form>
  );
}

function StudentGate({
  student,
  ready,
  sections,
  onSave,
  units,
  journeys,
}: {
  student: Student | null;
  ready: boolean;
  sections: string[];
  onSave: (s: Student | null) => void;
  units: Unit[];
  journeys: Record<string, Journey>;
}) {
  const started = units.filter((u) => journeys[u.id]?.pre || journeys[u.id]?.path).length;
  const completed = units.filter((u) => journeys[u.id]?.post).length;
  const measured = units.map((u) => journeys[u.id]).filter((j): j is Journey => Boolean(j?.pre && j?.post));
  const avgGain = measured.length
    ? Math.round(measured.reduce((a, j) => a + ((j.post?.percent ?? 0) - (j.pre?.percent ?? 0)), 0) / measured.length)
    : null;

  return (
    <section id="start" className="mx-auto max-w-7xl px-4 py-10">
      <div className="clay-card relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-lilac/40 blur-3xl" />
        {!ready ? (
          <div className="h-28 animate-pulse rounded-2xl bg-lilac-100" />
        ) : student ? (
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <span className="clay-icon grid h-16 w-16 place-items-center rounded-[1.4rem] font-display text-3xl">
                <span className="relative z-10">{student.name.charAt(0)}</span>
              </span>
              <div>
                <p className="text-sm font-bold text-mauve">مرحباً بكِ في رحلة الأثر 🌷</p>
                <h2 className="font-display text-2xl font-semibold text-deep">{student.name}</h2>
                <Chip tone="lilac" className="mt-1.5">
                  {student.section}
                </Chip>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              {[
                { v: `${started}`, l: "وحدات بدأتِها" },
                { v: `${completed}`, l: "وحدات مكتملة" },
                { v: avgGain === null ? "—" : signed(avgGain), l: "متوسط التحسن" },
              ].map((s) => (
                <div key={s.l} className="clay-inset px-4 py-3">
                  <p className="font-display text-2xl font-semibold text-deep">{s.v}</p>
                  <p className="text-xs font-bold text-mauve">{s.l}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <a href="#units" className="clay-btn">
                متابعة التعلّم <ArrowLeft size={18} />
              </a>
              <button type="button" className="clay-btn-soft" onClick={() => onSave(null)}>
                تغيير الطالبة
              </button>
            </div>
          </div>
        ) : (
          <div className="relative grid items-center gap-6 lg:grid-cols-[auto_1fr]">
            <div className="flex items-center gap-4">
              <ClayIcon icon={UserRound} size="lg" />
              <div>
                <h2 className="font-display text-2xl font-semibold text-deep">ابدئي رحلتكِ في منصة أثر</h2>
                <p className="mt-1 text-plum/75">أدخلي اسمكِ واختاري شعبتكِ لحفظ تقدّمكِ وقياس أثر تحسّنكِ.</p>
              </div>
            </div>
            <StudentForm sections={sections} onSubmit={onSave} />
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------- مشاركة ولي الأمر + حالة الإرسال ------------------------- */

function ParentLinkCard({ student }: { student: Student }) {
  const [code, setCode] = useState(() => getGuardianCode(student));
  const [copied, setCopied] = useState(false);
  useEffect(() => setCode(getGuardianCode(student)), [student]);

  const shareText = `متابعة مستوى ${student.name} (${student.section}) على منصة أثر\nكود المتابعة: ${code}\nالرابط: ${
    typeof window !== "undefined" ? `${window.location.origin}/parent` : "/parent"
  }`;

  return (
    <section className="mx-auto max-w-7xl px-4 pb-2">
      <div className="clay-card grid items-center gap-5 p-6 md:grid-cols-[auto_1fr]">
        <ClayIcon icon={ShieldCheck} size="lg" tone="mauve" />
        <div>
          <h3 className="font-display text-xl font-bold text-deep">مشاركة ولي الأمر مع مستوىكِ</h3>
          <p className="mt-1 text-sm leading-7 text-plum/80">
            {code
              ? "أرسلي هذا الكود إلى ولي أمركِ. عند دخوله إلى «متابعة ولي الأمر» سيظهر إشعار بأحدث نتيجة لكِ، ومستوى إتقانكِ، وأثر خطتكِ، ونقاط قوتكِ والمهارات التي تحتاج متابعة."
              : "سيظهر كود المتابعة هنا بعد أول إرسال لكِ في المنصة (مثل الاختبار القبلي). وباستخدامه يدخل ولي أمركِ إلى بوابة الإشعار بالنتيجة وتقرير تقدمكِ."}
          </p>
          {code && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span
                dir="ltr"
                className="rounded-xl bg-lilac-100 px-4 py-2 font-mono text-xl font-extrabold tracking-[0.35em] text-plum ring-1 ring-lilac"
              >
                {code}
              </span>
              <button
                type="button"
                className="clay-btn-soft clay-btn-sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(code);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  } catch {
                    /* الحافظة غير متاحة */
                  }
                }}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "نُسخ ✓" : "نسخ الكود"}
              </button>
              <button
                type="button"
                className="clay-btn clay-btn-sm"
                onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener")}
              >
                <Send size={15} /> إرسال لولي الأمر
              </button>
              <Link href="/parent" className="text-xs font-bold text-plum underline-offset-4 hover:underline">
                صفحة المتابعة
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function SyncBanner() {
  const [state, setState] = useState<SyncState>({ pending: 0, offline: false });
  useEffect(() => startOutboxWatcher(setState), []);
  if (!state.offline && state.pending === 0) return null;
  return (
    <div className="mx-auto max-w-7xl px-4">
      <div className="animate-fade-up flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
        <WifiOff size={17} className="shrink-0" />
        <span className="flex-1">
          {state.offline
            ? "لا يوجد اتصال بالإنترنت حالياً — إجاباتكِ تُحفظ في جهازكِ وسيُعاد إرسالها تلقائياً عند عودة الشبكة."
            : `لديكِ ${state.pending} إرسال بانتظار الوصول إلى المنصة — ستُعاد المحاولة تلقائياً.`}
        </span>
        <button
          type="button"
          className="clay-btn-soft clay-btn-sm"
          onClick={async () => {
            await retryNow();
            setState({ pending: pendingOutboxCount(), offline: typeof navigator !== "undefined" && navigator.onLine === false });
          }}
        >
          <RefreshCw size={14} /> إعادة المحاولة الآن
        </button>
      </div>
    </div>
  );
}

/* ------------------------------- خطوات الرحلة ------------------------------- */

function HowItWorks() {
  const steps: { icon: LucideIcon; title: string; text: string }[] = [
    { icon: ClipboardList, title: "الاختبار القبلي التشخيصي", text: "أسئلة قصيرة تحلّل مستوى إتقانكِ لكل مهارة أساسية في الوحدة." },
    { icon: Target, title: "اختيار المسار المناسب", text: "مسار علاجي لسدّ الفجوات أو إثرائي للتميّز، مع توصية ذكية حسب نتيجتكِ." },
    { icon: ListChecks, title: "تنفيذ الخطة والأنشطة", text: "شرح مبسّط وأنشطة تفاعلية، أو مشاريع إبداعية وأسئلة تطبيقية." },
    { icon: TrendingUp, title: "الاختبار البعدي وقياس الأثر", text: "مقارنة فورية بين أدائكِ قبل الخطة وبعدها ونسبة تحسّنكِ." },
  ];
  return (
    <section className="mx-auto max-w-7xl px-4 py-10">
      <SectionTitle center eyebrow="كيف تعمل المنصة؟" title="أربع خطوات تصنع أثركِ الرقمي" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <div key={s.title} className="clay-card relative p-6">
            <span className="absolute left-5 top-5 font-display text-5xl font-bold text-lilac-300">{i + 1}</span>
            <ClayIcon icon={s.icon} size="lg" tone={i % 2 ? "mauve" : "plum"} />
            <h3 className="mt-5 font-display text-lg font-semibold text-deep">{s.title}</h3>
            <p className="mt-2 text-sm leading-7 text-plum/75">{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------- الوحدات --------------------------------- */

function unitState(unit: Unit, j?: Journey): { label: string; tone: ChipTone; cta: string; progress: number } {
  if (!j || (!j.pre && !j.path)) return { label: "لم تبدئي بعد", tone: "white", cta: "ابدئي الوحدة", progress: 0 };
  if (j.post) {
    const d = j.pre ? j.post.percent - j.pre.percent : null;
    return { label: `مكتملة ✓${d !== null ? ` • ${signed(d)} نقطة` : ""}`, tone: "success", cta: "عرض قياس الأثر", progress: 100 };
  }
  if (!j.path) return { label: "بانتظار اختيار المسار", tone: "warning", cta: "اختاري مساركِ", progress: 25 };
  const list = j.path === "remedial" ? unit.basicSkills : unit.enrichSkills;
  const done = list.filter((s) => j.skills[s.id]).length;
  return {
    label: `قيد التنفيذ • المسار ${PATH_LABELS[j.path]}`,
    tone: "info",
    cta: "متابعة الخطة",
    progress: 30 + Math.round((done / Math.max(1, list.length)) * 55),
  };
}

function UnitsGrid({ units, journeys }: { units: Unit[]; journeys: Record<string, Journey> }) {
  return (
    <section id="units" className="mx-auto max-w-7xl px-4 py-12">
      <SectionTitle
        eyebrow="وحدات المنهج"
        title={`وحدات ${SUBJECT_NAME} — ${GRADE_NAME}`}
        subtitle="اختاري الوحدة وابدئي بالاختبار القبلي، ثم انطلقي في المسار المناسب لكِ: علاجي أو إثرائي."
      />
      {units.length === 0 ? (
        <EmptyState icon={BookOpen} title="لا توجد وحدات بعد" text="ستظهر الوحدات هنا بعد إضافتها من لوحة المعلمة." />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {units.map((u, i) => {
            const st = unitState(u, journeys[u.id]);
            return (
              <Link key={u.id} href={`/unit/${u.id}`} className="group clay-card flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1.5">
                <div className="relative mx-4 mt-4 aspect-[4/3] overflow-hidden rounded-[1.4rem] bg-[radial-gradient(circle_at_50%_38%,#ffffff,#f4eefa)]">
                  <Image
                    src={unitIcon(u.icon).src}
                    alt=""
                    fill
                    sizes="(min-width: 1280px) 22vw, (min-width: 768px) 45vw, 90vw"
                    className="object-contain p-3 mix-blend-multiply soft-edge transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-extrabold text-plum shadow-sm">
                    {unitOrdinal(i)}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-xl font-semibold leading-snug text-deep">{u.title}</h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-7 text-plum/75">{u.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Chip tone="mauve">{u.basicSkills.length} مهارات أساسية</Chip>
                    <Chip tone="lilac">{u.enrichSkills.length} مهارات إثرائية</Chip>
                  </div>
                  <div className="mt-auto pt-5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <Chip tone={st.tone}>{st.label}</Chip>
                      <span className="text-xs font-bold text-mauve">{st.progress}%</span>
                    </div>
                    <ProgressBar value={st.progress} />
                    <span className="clay-btn clay-btn-sm mt-4 w-full">
                      {st.cta} <ArrowLeft size={16} />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ---------------------------------- المسارات --------------------------------- */

function PathCard({
  image,
  title,
  subtitle,
  items,
  dark,
}: {
  image: string;
  title: string;
  subtitle: string;
  items: { icon: LucideIcon; t: string }[];
  dark?: boolean;
}) {
  return (
    <div className="clay-card grid items-center gap-5 overflow-hidden p-6 sm:grid-cols-[180px_1fr] sm:p-7">
      <div className="relative mx-auto aspect-square w-40 sm:w-full">
        <Image src={image} alt="" fill sizes="200px" className="animate-float-slow object-contain mix-blend-multiply soft-edge" />
      </div>
      <div>
        <Chip tone={dark ? "plum" : "mauve"}>{dark ? "للتميّز والإبداع" : "لسدّ الفجوات"}</Chip>
        <h3 className="mt-3 font-display text-2xl font-semibold text-deep">{title}</h3>
        <p className="mt-1 text-plum/75">{subtitle}</p>
        <ul className="mt-4 space-y-2.5">
          {items.map((it) => (
            <li key={it.t} className="flex items-center gap-3 text-[15px] font-medium text-deep">
              <ClayIcon icon={it.icon} size="xs" tone={dark ? "plum" : "lilac"} />
              {it.t}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PathsShowcase() {
  return (
    <section id="paths" className="mx-auto max-w-7xl px-4 py-12">
      <SectionTitle
        center
        eyebrow="الخطط العلاجية والإثرائية"
        title="مساران.. لهدفٍ واحد: أثرٌ حقيقي"
        subtitle="تختارين المسار المناسب لكِ في كل وحدة بناءً على تحليل نتيجتكِ في الاختبار القبلي."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <PathCard
          image="/images/path-remedial.jpg"
          title="المسار العلاجي"
          subtitle="يركّز على «المهارات الأساسية» في الوحدة"
          items={[
            { icon: BookOpen, t: "شرح مبسّط ومنظّم خطوة بخطوة" },
            { icon: Puzzle, t: "أنشطة تفاعلية ومحاكيات وتطبيقات قصيرة" },
            { icon: ListChecks, t: "مهام عملية ميسّرة لتجاوز الفجوات" },
            { icon: ClipboardList, t: "اختبار علاجي قصير لقياس الفهم بعد المعالجة" },
          ]}
        />
        <PathCard
          dark
          image="/images/path-enrich.jpg"
          title="المسار الإثرائي"
          subtitle="يركّز على «المهارات الإثرائية» المتقدمة في الوحدة"
          items={[
            { icon: Lightbulb, t: "تصميم نماذج ومشاريع تقنية إبداعية" },
            { icon: Code2, t: "كتابة كود أو سيناريو أو إعداد إنفوجرافيك وعرض" },
            { icon: PenTool, t: "رفع رابط العمل ووصفه والإجابة عن أسئلة تطبيقية" },
            { icon: Trophy, t: "تقييم ذاتي بمعايير واضحة وتقييم المعلمة" },
          ]}
        />
      </div>
    </section>
  );
}

/* -------------------------------- قياس الأثر -------------------------------- */

function UnitImpactRow({ label, title, pre, post, path }: { label: string; title: string; pre: number; post: number; path?: PathKind }) {
  const d = post - pre;
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-lilac/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold text-mauve">
            {label}
            {path ? ` • المسار ${PATH_LABELS[path]}` : ""}
          </p>
          <p className="font-bold text-deep">{title}</p>
        </div>
        <Chip tone={d > 0 ? "success" : d === 0 ? "lilac" : "warning"}>{signed(d)} نقطة</Chip>
      </div>
      <div className="mt-3 grid gap-2">
        <div className="flex items-center gap-3 text-xs font-bold text-mauve">
          <span className="w-10">قبل</span>
          <ProgressBar value={pre} tone="lilac" className="h-3" />
          <span className="w-10 text-left text-deep">{pre}%</span>
        </div>
        <div className="flex items-center gap-3 text-xs font-bold text-mauve">
          <span className="w-10">بعد</span>
          <ProgressBar value={post} className="h-3" />
          <span className="w-10 text-left text-deep">{post}%</span>
        </div>
      </div>
    </div>
  );
}

function ImpactBoard({
  units,
  journeys,
  student,
  ready,
}: {
  units: Unit[];
  journeys: Record<string, Journey>;
  student: Student | null;
  ready: boolean;
}) {
  const rows = units
    .map((u, i) => ({ u, i, j: journeys[u.id] }))
    .filter((x): x is { u: Unit; i: number; j: Journey } => Boolean(x.j?.pre && x.j?.post));
  const inProgress = units.filter((u) => journeys[u.id] && !journeys[u.id].post && (journeys[u.id].pre || journeys[u.id].path)).length;
  const avgPre = rows.length ? Math.round(rows.reduce((a, x) => a + (x.j.pre?.percent ?? 0), 0) / rows.length) : 0;
  const avgPost = rows.length ? Math.round(rows.reduce((a, x) => a + (x.j.post?.percent ?? 0), 0) / rows.length) : 0;
  const diff = avgPost - avgPre;
  const fb = feedbackFor(avgPre, avgPost);

  let content;
  if (!ready) content = <div className="h-40 animate-pulse rounded-2xl bg-lilac-100" />;
  else if (!student)
    content = (
      <div className="clay-inset p-6">
        <p className="font-bold text-deep">سجّلي دخولكِ أولاً لعرض قياس أثر تحسّنكِ في كل وحدة.</p>
        <a href="#start" className="clay-btn mt-4">
          ابدئي الآن <ArrowLeft size={18} />
        </a>
      </div>
    );
  else if (!rows.length)
    content = (
      <EmptyState
        icon={TrendingUp}
        title="لم يكتمل قياس الأثر بعد"
        text={`بعد إكمال الاختبار البعدي في أي وحدة ستظهر هنا نسبة تحسّنكِ فوراً.${inProgress ? ` لديكِ ${inProgress} وحدة قيد التنفيذ.` : ""}`}
      />
    );
  else
    content = (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="clay-inset p-5 text-center">
            <p className="text-sm font-bold text-mauve">متوسط الاختبار القبلي</p>
            <p className="mt-1 font-display text-4xl font-semibold text-deep">
              <CountUp value={avgPre} suffix="%" />
            </p>
          </div>
          <div className="rounded-[1.1rem] bg-[linear-gradient(150deg,#b597b0,#8c6d88_45%,#765a73)] p-5 text-center text-blush shadow-[0_18px_30px_-16px_rgba(118,90,115,0.7)]">
            <p className="text-sm font-bold text-lilac">متوسط الاختبار البعدي</p>
            <p className="mt-1 font-display text-4xl font-semibold">
              <CountUp value={avgPost} suffix="%" />
            </p>
          </div>
          <div className="clay-inset p-5 text-center">
            <p className="text-sm font-bold text-mauve">مقدار التحسن</p>
            <p className="mt-1 font-display text-4xl font-semibold text-deep">
              <CountUp value={diff} prefix={diff > 0 ? "+" : ""} />
            </p>
            <p className="text-xs font-bold text-mauve">نسبة التحسن {relativeGain(avgPre, avgPost)}%</p>
          </div>
        </div>
        <div className="rounded-2xl bg-lilac-100/80 p-5 ring-1 ring-lilac/70">
          <p className="font-display text-xl font-semibold text-deep">{fb.title}</p>
          <p className="mt-1 leading-7 text-plum/85">{fb.message}</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map(({ u, i, j }) => (
            <UnitImpactRow key={u.id} label={unitOrdinal(i)} title={u.title} pre={j.pre?.percent ?? 0} post={j.post?.percent ?? 0} path={j.path} />
          ))}
        </div>
      </div>
    );

  return (
    <section id="impact" className="mx-auto max-w-7xl px-4 py-12">
      <div className="clay-card relative overflow-hidden p-6 sm:p-9">
        <div className="grid gap-8 lg:grid-cols-[1fr_260px] lg:items-start">
          <div>
            <SectionTitle
              eyebrow="قياس أثر التحسين"
              title="كيف تغيّر أداؤكِ بعد الخطة؟"
              subtitle="مقارنة فورية بين نتيجتكِ في الاختبار القبلي والبعدي لكل وحدة، مع نسبة التحسن ورسالة تحفيزية."
            />
            {content}
          </div>
          <div className="relative order-first mx-auto aspect-square w-48 lg:order-none lg:w-full">
            <Image src="/images/impact.jpg" alt="" fill sizes="260px" className="animate-float-slow object-contain mix-blend-multiply soft-edge" />
          </div>
        </div>
      </div>
    </section>
  );
}
