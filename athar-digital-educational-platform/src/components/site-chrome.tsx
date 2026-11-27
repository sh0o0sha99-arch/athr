"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { Eye, EyeOff, KeyRound, LayoutDashboard, Lock, Menu, UserRound, X } from "lucide-react";
import { CraftBadge, Logo, Ornament } from "./brand";
import { Modal, Spinner } from "./ui";
import { EVT_ADMIN, adminLogin, errorMessage, flushOutbox, getToken, hasArabic, useStudent } from "@/lib/client";
import { DEVELOPER_CREDIT, GRADE_NAME, PLATFORM_NAME, SCHOOL_NAME, SUBJECT_NAME } from "@/lib/shared";

const NAV = [
  { href: "/", label: "الرئيسية" },
  { href: "/#units", label: "الوحدات" },
  { href: "/#paths", label: "المسارات" },
  { href: "/#impact", label: "قياس الأثر" },
  { href: "/parent", label: "ولي الأمر" },
];

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { student } = useStudent();
  const [loginOpen, setLoginOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const sync = () => setIsAdmin(Boolean(getToken()));
    sync();
    window.addEventListener(EVT_ADMIN, sync);
    void flushOutbox();
    return () => window.removeEventListener(EVT_ADMIN, sync);
  }, []);

  useEffect(() => {
    setMenu(false);
  }, [pathname]);

  return (
    <>
      {/* شريط اسم المدرسة أعلى الواجهة */}
      <div className="relative overflow-hidden bg-[linear-gradient(90deg,#8c6d88,#ab8da6_50%,#8c6d88)] text-blush print:hidden">
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-20" />
        <div className="relative mx-auto flex max-w-7xl items-center justify-center gap-3 px-4 py-2.5 sm:justify-between">
          <span className="hidden text-xs font-medium text-lilac/90 md:block">
            {SUBJECT_NAME} • {GRADE_NAME}
          </span>
          <span className="flex items-center gap-3 font-display text-lg font-semibold tracking-wide sm:text-xl">
            <Ornament className="text-lilac" />
            {SCHOOL_NAME}
            <Ornament className="text-lilac" />
          </span>
          <span className="hidden text-xs font-medium text-lilac/90 md:block">منصة {PLATFORM_NAME} التعليمية</span>
        </div>
      </div>

      <header className="sticky top-0 z-50 border-b border-lilac/50 bg-blush/80 backdrop-blur-xl print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
          <Link href="/" aria-label="الصفحة الرئيسية — أثر" className="shrink-0">
            <span className="sm:hidden">
              <Logo size="sm" />
            </span>
            <span className="hidden sm:inline-flex">
              <Logo size="md" />
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-xl px-4 py-2 text-[15px] font-bold text-plum transition hover:bg-lilac-100">
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {student && (
              <span className="hidden items-center gap-1.5 rounded-full bg-lilac-100 px-3 py-1.5 text-sm font-bold text-plum ring-1 ring-lilac/60 md:inline-flex">
                <UserRound size={15} />
                {student.name.split(" ")[0]}
              </span>
            )}
            {isAdmin ? (
              <Link href="/teacher" className="clay-btn clay-btn-sm">
                <LayoutDashboard size={16} />
                <span className="hidden sm:inline">لوحة المعلمة</span>
              </Link>
            ) : (
              <button type="button" onClick={() => setLoginOpen(true)} className="clay-btn clay-btn-sm" aria-label="دخول المعلمة">
                <Lock size={16} />
                <span className="sm:hidden">المعلمة</span>
                <span className="hidden sm:inline">دخول المعلمة</span>
              </button>
            )}
            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-xl bg-lilac-100 text-plum lg:hidden"
              onClick={() => setMenu((v) => !v)}
              aria-label="القائمة"
            >
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {menu && (
          <nav className="animate-fade grid gap-1 border-t border-lilac/40 px-4 pb-4 pt-2 lg:hidden">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setMenu(false)} className="rounded-xl px-4 py-3 font-bold text-plum hover:bg-lilac-100">
                {n.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      <Modal open={loginOpen} onClose={() => setLoginOpen(false)} title="دخول المعلمة">
        <TeacherLoginForm
          onSuccess={() => {
            setLoginOpen(false);
            router.push("/teacher");
          }}
        />
      </Modal>
    </>
  );
}

export function TeacherLoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [capsLock, setCapsLock] = useState(false);
  const arabicTyped = hasArabic(password);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await adminLogin(password);
      onSuccess();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const trackCaps = (e: KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === "function") setCapsLock(e.getModifierState("CapsLock"));
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex items-center gap-4 rounded-2xl bg-lilac-100/70 p-3">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-white">
          <Image src="/images/teacher.jpg" alt="" fill sizes="80px" className="object-cover mix-blend-multiply soft-edge" />
        </div>
        <p className="text-sm leading-7 text-plum/85">
          مساحة خاصة بالمعلمة لتحليل نواتج التعلم ومتابعة الخطط العلاجية والإثرائية وقياس الأثر وإعداد التقارير.
        </p>
      </div>
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-plum">كلمة المرور</span>
        <div className="relative">
          <input
            type={show ? "text" : "password"}
            dir="ltr"
            autoFocus
            autoComplete="current-password"
            className="clay-input pl-12 text-left"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={trackCaps}
            onKeyUp={trackCaps}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="••••••••"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-mauve hover:text-plum"
            aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </label>
      {arabicTyped && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium leading-7 text-amber-900">
          تنبيه: لوحة المفاتيح على اللغة العربية — سنحاول مطابقة الأحرف تلقائياً، ويُفضّل التبديل إلى الإنجليزية (EN).
        </p>
      )}
      {capsLock && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">تنبيه: مفتاح الأحرف الكبيرة (Caps Lock) مفعّل.</p>
      )}
      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">{error}</p>}
      <button type="submit" className="clay-btn w-full" disabled={loading || !password}>
        {loading ? <Spinner /> : <KeyRound size={18} />}
        دخول لوحة التحكم
      </button>
    </form>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 print:hidden">
      <div className="mx-auto max-w-7xl px-4 pb-8">
        <div className="clay-card overflow-hidden">
          <div className="grid gap-8 p-7 md:grid-cols-3 md:items-center md:p-9">
            <div>
              <Logo size="sm" />
              <p className="mt-4 max-w-sm text-sm leading-7 text-plum/80">
                منصة تعليمية تفاعلية لتحليل نواتج التعلم وبناء الخطط العلاجية والإثرائية وقياس أثر التحسين في مادة {SUBJECT_NAME} —{" "}
                {GRADE_NAME}.
              </p>
            </div>
            <div className="text-center">
              <p className="flex items-center justify-center gap-2 font-display text-2xl font-semibold text-deep">
                <Ornament className="text-mauve" />
                {SCHOOL_NAME}
                <Ornament className="text-mauve" />
              </p>
              <p className="mt-1 text-sm text-mauve">تعلّمٌ يُقاس أثره.. وتميّزٌ يُبنى</p>
            </div>
            <nav className="flex flex-wrap gap-2 md:justify-end">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-xl bg-lilac-100 px-3 py-1.5 text-sm font-bold text-plum hover:bg-lilac-200">
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex flex-col items-center justify-between gap-3 border-t border-lilac/50 bg-lilac-100/60 px-7 py-4 sm:flex-row">
            <div className="flex items-center gap-2.5">
              <CraftBadge size={36} />
              <span className="font-display text-base font-semibold text-plum">{DEVELOPER_CREDIT}</span>
            </div>
            <span className="text-xs text-mauve">
              © {new Date().getFullYear()} منصة {PLATFORM_NAME} — {SCHOOL_NAME}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
