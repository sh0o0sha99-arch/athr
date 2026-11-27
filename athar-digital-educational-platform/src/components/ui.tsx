"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { CheckCircle2, CloudOff, Database, FileSpreadsheet, HardDrive, X } from "lucide-react";
import {
  PATH_LABELS,
  SHEET_LABELS,
  STATUS_LABELS,
  cn,
  type ResponsePath,
  type ResponseStatus,
  type SheetStatus,
} from "@/lib/shared";
import type { SubmitOutcome } from "@/lib/client";

/* ------------------------------ Clay icon ------------------------------ */

export type IconTone = "plum" | "deep" | "mauve" | "lilac" | "soft";

export function ClayIcon({
  icon: Icon,
  tone = "plum",
  size = "md",
  className,
}: {
  icon: LucideIcon;
  tone?: IconTone;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const dims = {
    xs: "h-8 w-8 rounded-[0.7rem]",
    sm: "h-10 w-10 rounded-xl",
    md: "h-12 w-12 rounded-2xl",
    lg: "h-16 w-16 rounded-[1.35rem]",
  }[size];
  const px = { xs: 15, sm: 18, md: 22, lg: 30 }[size];
  return (
    <span className={cn("clay-icon inline-flex shrink-0 items-center justify-center", tone !== "plum" && `tone-${tone}`, dims, className)}>
      <Icon size={px} strokeWidth={2.2} className="relative z-10" />
    </span>
  );
}

/* -------------------------------- Chips -------------------------------- */

export type ChipTone = "lilac" | "plum" | "mauve" | "success" | "warning" | "info" | "danger" | "white";

const CHIP: Record<ChipTone, string> = {
  lilac: "bg-lilac-100 text-plum border border-lilac/70",
  plum: "bg-orchid text-blush border border-orchid",
  mauve: "bg-mauve/15 text-plum border border-mauve/30",
  success: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border border-amber-200",
  info: "bg-violet-50 text-violet-800 border border-violet-200",
  danger: "bg-rose-50 text-rose-800 border border-rose-200",
  white: "bg-white text-plum border border-lilac/70",
};

export function Chip({ children, tone = "lilac", className }: { children: ReactNode; tone?: ChipTone; className?: string }) {
  return <span className={cn("chip", CHIP[tone], className)}>{children}</span>;
}

const STATUS_TONE: Record<ResponseStatus, ChipTone> = {
  started: "lilac",
  completed: "success",
  needs_support: "warning",
  submitted: "info",
  reviewed: "plum",
};

export function StatusBadge({ status }: { status: ResponseStatus }) {
  return (
    <Chip tone={STATUS_TONE[status]} className="whitespace-nowrap">
      {STATUS_LABELS[status]}
    </Chip>
  );
}

export function PathBadge({ path }: { path: ResponsePath | null | undefined }) {
  if (!path) return <Chip tone="white">لم يُحدَّد</Chip>;
  const tone: ChipTone = path === "remedial" ? "mauve" : path === "enrichment" ? "plum" : "lilac";
  return (
    <Chip tone={tone} className="whitespace-nowrap">
      {PATH_LABELS[path]}
    </Chip>
  );
}

const SHEET_TONE: Record<SheetStatus, ChipTone> = {
  sent: "success",
  sent_browser: "success",
  pending: "lilac",
  failed: "danger",
  unreachable: "warning",
  not_configured: "white",
};

export function SheetBadge({ status }: { status: SheetStatus }) {
  return (
    <Chip tone={SHEET_TONE[status]} className="whitespace-nowrap">
      {SHEET_LABELS[status]}
    </Chip>
  );
}

/* ------------------------------- Progress ------------------------------ */

export function ProgressBar({
  value,
  className,
  tone = "plum",
}: {
  value: number;
  className?: string;
  tone?: "plum" | "mauve" | "lilac";
}) {
  const v = Math.max(0, Math.min(100, value));
  const bg =
    tone === "plum"
      ? "bg-[linear-gradient(270deg,#957f89,#8c6d88_60%,#765a73)]"
      : tone === "mauve"
        ? "bg-[linear-gradient(270deg,#e4d8de,#957f89)]"
        : "bg-[linear-gradient(270deg,#efe9f7,#cfc3e4)]";
  return (
    <div
      className={cn("w-full overflow-hidden rounded-full bg-lilac-200/80", /(^|\s)h-/.test(className ?? "") ? "" : "h-2.5", className)}
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out", bg)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function ScoreRing({
  value,
  size = 128,
  stroke = 12,
  label,
  color = "#8c6d88",
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  color?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(v), 60);
    return () => clearTimeout(t);
  }, [v]);
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#ece4f4" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown / 100)}
          style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(.2,.7,.2,1)" }}
        />
      </svg>
      <div className="absolute text-center">
        <div className="text-2xl font-extrabold text-deep" style={{ fontSize: size * 0.2 }}>
          {Math.round(v)}%
        </div>
        {label && <div className="text-xs font-bold text-mauve">{label}</div>}
      </div>
    </div>
  );
}

export function CountUp({ value, duration = 1200, suffix = "", prefix = "" }: { value: number; duration?: number; suffix?: string; prefix?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return (
    <>
      {prefix}
      {n}
      {suffix}
    </>
  );
}

export function Confetti({ count = 46 }: { count?: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.9,
      dur: 2.2 + Math.random() * 1.8,
      color: ["#8c6d88", "#957f89", "#cfc3e4", "#765a73", "#e7b9c9", "#b8a3ad"][i % 6],
      size: 6 + Math.random() * 7,
    })),
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            background: p.color,
            width: p.size,
            height: p.size * 0.55,
          }}
        />
      ))}
    </div>
  );
}

/* --------------------------------- Modal -------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-3 sm:items-center" role="dialog" aria-modal="true">
      <div className="animate-fade absolute inset-0 bg-deep/35 backdrop-blur-[3px]" onClick={onClose} />
      <div
        className={cn(
          "clay-card animate-pop relative z-10 max-h-[92vh] w-full overflow-y-auto p-5 sm:p-7",
          wide ? "max-w-4xl" : "max-w-lg",
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="font-display text-xl font-bold text-deep">{title}</div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lilac-100 text-plum transition hover:bg-lilac-200"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------ نافذة تأكيد داخل التطبيق ------------------------
 * بديل لـ window.confirm الذي تتجاهله بعض الإطارات المضمّنة (sandboxed iframes). */

export type ConfirmOptions = { title: string; message?: string; confirmLabel?: string; danger?: boolean };

export function useConfirm() {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...opts, resolve })),
    [],
  );
  const close = (value: boolean) => {
    state?.resolve(value);
    setState(null);
  };
  const dialog = (
    <Modal open={state !== null} onClose={() => close(false)} title={state?.title}>
      {state && (
        <div className="space-y-5">
          {state.message && <p className="leading-8 text-plum/85">{state.message}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => close(false)}>
              إلغاء
            </button>
            <button
              type="button"
              autoFocus
              className={cn("clay-btn-sm", state.danger ? "clay-btn-soft clay-btn-danger" : "clay-btn")}
              onClick={() => close(true)}
            >
              {state.confirmLabel ?? "تأكيد"}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
  return { confirm, dialog };
}

/* ------------------------------ Misc blocks ----------------------------- */

export function SectionTitle({
  eyebrow,
  title,
  subtitle,
  center = false,
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  center?: boolean;
}) {
  return (
    <div className={cn("mb-8", center && "mx-auto max-w-2xl text-center")}>
      {eyebrow && (
        <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-lilac-100 px-3 py-1 text-xs font-extrabold text-mauve ring-1 ring-lilac/70">
          {eyebrow}
        </span>
      )}
      <h2 className="font-display text-3xl font-semibold leading-tight text-deep md:text-[2.4rem]">{title}</h2>
      {subtitle && <p className="mt-3 text-base leading-8 text-plum/80 md:text-lg">{subtitle}</p>}
    </div>
  );
}

export function EmptyState({ title, text, icon: Icon }: { title: string; text?: string; icon: LucideIcon }) {
  return (
    <div className="clay-inset flex flex-col items-center gap-3 px-6 py-10 text-center">
      <ClayIcon icon={Icon} tone="lilac" size="lg" />
      <p className="font-display text-lg text-deep">{title}</p>
      {text && <p className="max-w-md text-sm leading-7 text-plum/75">{text}</p>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn("spinner", className)} aria-label="جارٍ التحميل" />;
}

/* --------------------------- Submission notice -------------------------- */

export type Notice = { title: string; detail?: string; outcome: SubmitOutcome };

export function OutcomeLines({ outcome }: { outcome: SubmitOutcome }) {
  const lines: { ok: boolean; text: string; icon: LucideIcon }[] = [];
  if (outcome.server) lines.push({ ok: true, icon: Database, text: "حُفظت إجابتكِ في سجل المنصة ولوحة المعلمة" });
  else lines.push({ ok: false, icon: CloudOff, text: "تعذّر الاتصال بالمنصة الآن — سيُعاد الإرسال تلقائياً" });
  if (outcome.sheet === "sent" || outcome.sheet === "sent_browser") {
    lines.push({ ok: true, icon: FileSpreadsheet, text: "أُرسلت إلى سجل Google Sheets الخاص بالمعلمة" });
  } else if (outcome.sheet === "not_configured") {
    lines.push({ ok: false, icon: FileSpreadsheet, text: "لم يُربط Google Sheets بعد — حُفظت النسخة في المنصة وفي جهازكِ" });
  } else if (outcome.sheet === "failed" || outcome.sheet === "unreachable") {
    lines.push({ ok: false, icon: FileSpreadsheet, text: "تعذّر الإرسال إلى Google Sheets حالياً — ستتم المزامنة لاحقاً" });
  }
  lines.push({ ok: true, icon: HardDrive, text: "حُفظت نسخة احتياطية في متصفح جهازكِ" });
  return (
    <ul className="space-y-2">
      {lines.map((l, i) => (
        <li
          key={i}
          className={cn(
            "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium",
            l.ok ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900",
          )}
        >
          <l.icon size={18} className="shrink-0" />
          {l.text}
        </li>
      ))}
    </ul>
  );
}

export function SubmitNotice({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  return (
    <Modal open={notice !== null} onClose={onClose}>
      {notice && (
        <div className="text-center">
          <div className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#ffffff,#ebe3f4_60%,#cfc3e4)] shadow-[0_16px_30px_-12px_rgba(79,56,65,0.55)]">
            <CheckCircle2 size={44} className="text-plum" />
          </div>
          <h3 className="font-display text-2xl font-semibold text-deep">{notice.title}</h3>
          {notice.detail && <p className="mt-2 leading-7 text-plum/80">{notice.detail}</p>}
          <div className="mt-5 text-right">
            <OutcomeLines outcome={notice.outcome} />
          </div>
          <button type="button" onClick={onClose} className="clay-btn mt-6 w-full">
            متابعة
          </button>
        </div>
      )}
    </Modal>
  );
}
