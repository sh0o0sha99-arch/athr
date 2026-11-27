"use client";

import Image from "next/image";
import { cn } from "@/lib/shared";

/** شارة الشعار المجسّمة: كتاب طيني مفتوح ومصباح إبداع، بلا صاروخ أو بصمة. */
export function LogoMark({ size = 52, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn("brand-learning-mark relative inline-block shrink-0", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Image
        src="/images/logo-learning.jpg"
        alt=""
        fill
        sizes={`${size}px`}
        className="brand-learning-image soft-edge object-contain"
      />
    </span>
  );
}

const SIZES = {
  sm: { mark: 48, word: 23, subtitle: 11, credit: 9, gap: "gap-1" },
  md: { mark: 58, word: 28, subtitle: 13, credit: 10, gap: "gap-1.5" },
  lg: { mark: 96, word: 52, subtitle: 24, credit: 17, gap: "gap-2" },
  xl: { mark: 132, word: 72, subtitle: 32, credit: 21, gap: "gap-2.5" },
} as const;

/** الشعار الكامل: «أثر» + «منصة تعلم وإبداع» + سطر التنفيذ */
export function Logo({
  size = "md",
  className,
}: {
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const s = SIZES[size];
  return (
    <span
      className={cn("brand-lockup inline-flex select-none items-center", s.gap, className)}
      role="img"
      aria-label="أثر — منصة تعلم وإبداع — تنفيذ: أ/عائشه الثبيتي"
    >
      <LogoMark size={s.mark} />
      <span className="brand-word-stack">
        <span className="brand-heading">
          <span className="brand-wordmark-primary" style={{ fontSize: s.word }}>
            أثر
          </span>
          <span className="brand-subtitle" style={{ fontSize: s.subtitle }}>
            منصة تعلم وإبداع
          </span>
        </span>
        <span className="brand-credit" style={{ fontSize: s.credit }}>
          تنفيذ: أ/عائشه الثبيتي
        </span>
      </span>
    </span>
  );
}

/** أيقونة التذييل والتقارير — نفس الشارة المجسّمة للشعار */
export function CraftBadge({ size = 34 }: { size?: number }) {
  return <LogoMark size={size} />;
}

/** زخرفة صغيرة بجانب اسم المدرسة */
export function Ornament({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" className={cn("shrink-0", className)}>
      <path d="M12 2 L14.2 9.8 L22 12 L14.2 14.2 L12 22 L9.8 14.2 L2 12 L9.8 9.8 Z" fill="currentColor" />
    </svg>
  );
}
