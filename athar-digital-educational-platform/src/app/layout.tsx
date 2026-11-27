import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/tajawal/400.css";
import "@fontsource/tajawal/500.css";
import "@fontsource/tajawal/700.css";
import "@fontsource/tajawal/800.css";
import "@fontsource/tajawal/900.css";
import "./globals.css";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: {
    default: "أثر | الثانوية الثامنة عشرة",
    template: "%s | أثر",
  },
  description:
    "منصة أثر التعليمية لتحليل نواتج التعلم والخطط العلاجية والإثرائية وقياس أثر التحسين في التقنية الرقمية للصف الأول الثانوي، مع إشعار ولي الأمر بنتيجة ابنته عبر بوابة متابعة خاصة — الثانوية الثامنة عشرة.",
};

export const viewport: Viewport = {
  themeColor: "#fffafb",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen font-sans text-deep antialiased">
        <SiteHeader />
        <main className="min-h-[60vh]">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
