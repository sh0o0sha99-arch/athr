"use client";

import { useEffect, useState } from "react";
import { Binary, CircuitBoard, Code2, Puzzle, RotateCcw, Sparkles } from "lucide-react";
import { cn, shuffle, type MatchPair } from "@/lib/shared";
import { ClayIcon } from "../ui";

function WidgetHeader({ icon, title, hint }: { icon: typeof Binary; title: string; hint?: string }) {
  return (
    <div className="flex items-center gap-3">
      <ClayIcon icon={icon} size="sm" tone="lilac" />
      <div>
        <p className="font-display text-base font-semibold text-deep">{title}</p>
        {hint && <p className="text-xs text-plum/70">{hint}</p>}
      </div>
    </div>
  );
}

/* --------------------------- لوحة البتات (ثنائي) --------------------------- */

const PLACE_VALUES = [128, 64, 32, 16, 8, 4, 2, 1];

export function BinaryWidget() {
  const [bits, setBits] = useState<number[]>(() => PLACE_VALUES.map(() => 0));
  const [target, setTarget] = useState(13);
  const decimal = bits.reduce((s, b, i) => s + b * PLACE_VALUES[i], 0);
  const solved = decimal === target;

  const toggle = (i: number) => setBits((b) => b.map((v, j) => (j === i ? (v ? 0 : 1) : v)));
  const reset = () => setBits(PLACE_VALUES.map(() => 0));
  const challenge = () => {
    setTarget(1 + Math.floor(Math.random() * 255));
    reset();
  };

  return (
    <div className="clay-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <WidgetHeader icon={Binary} title="لوحة البتات التفاعلية" hint="اضغطي على البت لتحويله بين 0 و 1" />
        <span
          className={cn(
            "chip border",
            solved ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-lilac bg-white text-plum",
          )}
        >
          {solved ? `أحسنتِ! كوّنتِ العدد ${target} 🎉` : `التحدي: كوّني العدد ${target}`}
        </span>
      </div>

      <div dir="ltr" className="mt-5 grid grid-cols-8 gap-1.5 sm:gap-2.5">
        {PLACE_VALUES.map((v, i) => (
          <button key={v} type="button" onClick={() => toggle(i)} className="flex flex-col items-center gap-1.5">
            <span className="text-[11px] font-extrabold text-mauve">{v}</span>
            <span
              className={cn(
                "grid h-12 w-full place-items-center rounded-xl text-xl font-extrabold transition sm:h-14",
                bits[i] ? "clay-icon" : "clay-inset text-mauve",
              )}
            >
              <span className="relative z-10">{bits[i]}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-2 text-center sm:grid-cols-3">
        <div className="clay-inset p-3">
          <p className="text-xs font-bold text-mauve">النظام العشري</p>
          <p className="text-2xl font-extrabold text-deep">{decimal}</p>
        </div>
        <div className="clay-inset p-3">
          <p className="text-xs font-bold text-mauve">النظام الثنائي</p>
          <p dir="ltr" className="font-mono text-xl font-bold text-deep">
            {bits.join("")}
          </p>
        </div>
        <div className="clay-inset p-3">
          <p className="text-xs font-bold text-mauve">السداسي عشر</p>
          <p dir="ltr" className="font-mono text-xl font-bold text-deep">
            {decimal.toString(16).toUpperCase()}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="clay-btn-soft clay-btn-sm" onClick={challenge}>
          <Sparkles size={15} /> تحدٍّ جديد
        </button>
        <button type="button" className="clay-btn-soft clay-btn-sm" onClick={reset}>
          <RotateCcw size={15} /> تصفير
        </button>
      </div>
    </div>
  );
}

/* ------------------------- محاكي البوابات المنطقية ------------------------- */

type Gate = "AND" | "OR" | "NOT";
const GATE_FN: Record<Gate, (a: number, b: number) => number> = {
  AND: (a, b) => a & b,
  OR: (a, b) => a | b,
  NOT: (a) => (a ? 0 : 1),
};
const GATE_INFO: Record<Gate, string> = {
  AND: "بوابة AND: المخرج 1 فقط إذا كان المدخلان A و B كلاهما 1",
  OR: "بوابة OR: المخرج 1 إذا كان أحد المدخلين على الأقل يساوي 1",
  NOT: "بوابة NOT: تعكس قيمة المدخل A",
};

function GateSvg({ gate, a, b, out }: { gate: Gate; a: number; b: number; out: number }) {
  const on = "#8c6d88";
  const off = "#ddd2ec";
  return (
    <svg viewBox="0 0 170 90" className="h-24 w-44 sm:h-28 sm:w-52" aria-hidden="true">
      <defs>
        <linearGradient id="gateFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e5dcf1" />
        </linearGradient>
      </defs>
      {gate === "NOT" ? (
        <line x1="0" y1="45" x2="46" y2="45" stroke={a ? on : off} strokeWidth="5" strokeLinecap="round" />
      ) : (
        <>
          <line x1="0" y1="28" x2="44" y2="28" stroke={a ? on : off} strokeWidth="5" strokeLinecap="round" />
          <line x1="0" y1="62" x2="44" y2="62" stroke={b ? on : off} strokeWidth="5" strokeLinecap="round" />
        </>
      )}
      <line x1={gate === "NOT" ? 112 : 112} y1="45" x2="170" y2="45" stroke={out ? on : off} strokeWidth="5" strokeLinecap="round" />
      {gate === "AND" && <path d="M40 12 H78 A33 33 0 0 1 78 78 H40 Z" fill="url(#gateFill)" stroke="#8c6d88" strokeWidth="3" />}
      {gate === "OR" && <path d="M36 12 Q58 45 36 78 Q88 78 114 45 Q88 12 36 12 Z" fill="url(#gateFill)" stroke="#8c6d88" strokeWidth="3" />}
      {gate === "NOT" && (
        <>
          <path d="M44 14 L100 45 L44 76 Z" fill="url(#gateFill)" stroke="#8c6d88" strokeWidth="3" />
          <circle cx="106" cy="45" r="6" fill="#ffffff" stroke="#8c6d88" strokeWidth="3" />
        </>
      )}
      <text x={gate === "NOT" ? 62 : 70} y="50" textAnchor="middle" fontSize="13" fontWeight="800" fill="#8c6d88" fontFamily="monospace">
        {gate}
      </text>
    </svg>
  );
}

function BitToggle({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(value ? 0 : 1)}
      className={cn(
        "flex items-center gap-2 rounded-xl px-3 py-2 font-mono text-sm font-extrabold transition",
        value ? "clay-icon" : "clay-inset text-plum",
      )}
    >
      <span className="relative z-10">
        {label} = {value}
      </span>
    </button>
  );
}

export function LogicWidget() {
  const [gate, setGate] = useState<Gate>("AND");
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const out = GATE_FN[gate](a, b);
  const rows: number[][] = gate === "NOT" ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]];

  return (
    <div className="clay-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <WidgetHeader icon={CircuitBoard} title="محاكي البوابات المنطقية" hint="غيّري المدخلات ولاحظي المخرج وجدول الحقيقة" />
        <div className="flex gap-1.5" dir="ltr">
          {(["AND", "OR", "NOT"] as Gate[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGate(g)}
              className={cn(
                "rounded-xl px-3.5 py-1.5 font-mono text-sm font-extrabold transition",
                gate === g ? "bg-orchid text-blush shadow" : "bg-white text-plum ring-1 ring-lilac hover:bg-lilac-100",
              )}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div dir="ltr" className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:gap-5">
        <div className="flex flex-col gap-3">
          <BitToggle label="A" value={a} onChange={setA} />
          {gate !== "NOT" && <BitToggle label="B" value={b} onChange={setB} />}
        </div>
        <GateSvg gate={gate} a={a} b={b} out={out} />
        <div className="flex flex-col items-center gap-1.5">
          <span
            className={cn(
              "h-14 w-14 rounded-full transition-all duration-300",
              out
                ? "bg-[radial-gradient(circle_at_35%_30%,#fffbe8,#f7cf5c_55%,#c58b16)] shadow-[0_0_34px_10px_rgba(247,207,92,0.55)]"
                : "bg-[radial-gradient(circle_at_35%_30%,#ffffff,#e6def0_60%,#cfc3e4)] shadow-inner",
            )}
          />
          <span className="font-mono text-sm font-extrabold text-plum">OUT = {out}</span>
        </div>
      </div>

      <p className="mt-4 text-center text-sm font-medium text-plum/80">{GATE_INFO[gate]}</p>

      <div className="mx-auto mt-4 max-w-xs overflow-hidden rounded-2xl ring-1 ring-lilac/70">
        <table dir="ltr" className="w-full text-center font-mono text-sm">
          <thead className="bg-lilac-100 text-plum">
            <tr>
              <th className="py-2">A</th>
              {gate !== "NOT" && <th className="py-2">B</th>}
              <th className="py-2">OUT</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const active = gate === "NOT" ? r[0] === a : r[0] === a && r[1] === b;
              const o = GATE_FN[gate](r[0], r[1] ?? 0);
              return (
                <tr key={r.join("")} className={cn("border-t border-lilac/40", active ? "bg-orchid font-extrabold text-blush" : "bg-white text-deep")}>
                  <td className="py-1.5">{r[0]}</td>
                  {gate !== "NOT" && <td className="py-1.5">{r[1]}</td>}
                  <td className="py-1.5">{o}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------ محرر HTML مباشر ----------------------------- */

export function HtmlPlayground({ initial }: { initial: string }) {
  const start = initial || "<h1>مرحباً</h1>\n<p>اكتبي كود HTML هنا.</p>";
  const [code, setCode] = useState(start);
  const [doc, setDoc] = useState(start);

  useEffect(() => {
    const t = setTimeout(() => setDoc(code), 350);
    return () => clearTimeout(t);
  }, [code]);

  const srcDoc = /<html[\s>]/i.test(doc)
    ? doc
    : `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>body{font-family:Tahoma,Arial,sans-serif;padding:14px;color:#765a73;line-height:1.7}</style></head><body>${doc}</body></html>`;

  return (
    <div className="clay-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <WidgetHeader icon={Code2} title="محرر HTML المباشر" hint="عدّلي الكود وشاهدي النتيجة فوراً في المعاينة" />
        <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => setCode(start)}>
          <RotateCcw size={15} /> استعادة الكود
        </button>
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <textarea
          dir="ltr"
          spellCheck={false}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-label="محرر الكود"
          className="clay-inset min-h-[270px] w-full resize-y p-4 text-left font-mono text-[13px] leading-6 text-deep outline-none"
        />
        <div className="overflow-hidden rounded-2xl border border-lilac/70 bg-white">
          <div className="flex items-center gap-1.5 border-b border-lilac/50 bg-lilac-100 px-3 py-2" dir="ltr">
            <span className="h-2.5 w-2.5 rounded-full bg-mauve" />
            <span className="h-2.5 w-2.5 rounded-full bg-lilac" />
            <span className="h-2.5 w-2.5 rounded-full bg-orchid" />
            <span className="ml-2 text-xs font-bold text-plum">المعاينة</span>
          </div>
          <iframe title="معاينة الصفحة" sandbox="" srcDoc={srcDoc} className="h-[236px] w-full bg-white" />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- نشاط المطابقة -------------------------------- */

export function MatchingActivity({
  pairs,
  onChecked,
}: {
  pairs: MatchPair[];
  onChecked?: (correct: number, total: number) => void;
}) {
  const [options] = useState(() => shuffle(pairs.map((p) => p.b)));
  const [sel, setSel] = useState<string[]>(() => pairs.map(() => ""));
  const [checked, setChecked] = useState(false);
  const correct = pairs.filter((p, i) => sel[i] === p.b).length;

  return (
    <div className="clay-panel p-5">
      <WidgetHeader icon={Puzzle} title="نشاط المطابقة" hint="اختاري لكل عنصر ما يناسبه من القائمة" />
      <div className="mt-4 space-y-2.5">
        {pairs.map((p, i) => (
          <div
            key={i}
            className={cn(
              "grid items-center gap-2 rounded-2xl border bg-white p-2.5 sm:grid-cols-[1fr_1.4fr]",
              checked ? (sel[i] === p.b ? "border-emerald-300 bg-emerald-50/50" : "border-rose-300 bg-rose-50/50") : "border-lilac/60",
            )}
          >
            <span dir="auto" className="rounded-xl bg-lilac-100 px-3 py-2 text-center font-bold text-plum">
              {p.a}
            </span>
            <select
              className="clay-input py-2"
              value={sel[i]}
              onChange={(e) => {
                const v = e.target.value;
                setSel((prev) => prev.map((x, k) => (k === i ? v : x)));
                setChecked(false);
              }}
            >
              <option value="">اختاري...</option>
              {options.map((o, k) => (
                <option key={`${o}-${k}`} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="clay-btn-soft clay-btn-sm"
          disabled={sel.some((s) => !s)}
          onClick={() => {
            setChecked(true);
            onChecked?.(correct, pairs.length);
          }}
        >
          تحقّقي من المطابقة
        </button>
        {checked && (
          <span className={cn("chip border", correct === pairs.length ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800")}>
            {correct} من {pairs.length} صحيحة {correct === pairs.length ? "— ممتاز! 🌟" : "— حاولي تصحيح الباقي"}
          </span>
        )}
      </div>
    </div>
  );
}
