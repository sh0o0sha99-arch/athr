import { NextResponse } from "next/server";
import { buildParentReport, ensureDb, findGuardianByCode, getAdminSettings } from "@/lib/server";
import { normalizeCode } from "@/lib/shared";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, no-cache, max-age=0, must-revalidate" };

/* حماية بسيطة من تخمين الأكواد: 10 محاولات لكل عنوان IP كل 5 دقائق */
const attempts = new Map<string, { n: number; t: number }>();
function throttled(ip: string): boolean {
  const now = Date.now();
  const rec = attempts.get(ip);
  if (rec && now - rec.t < 5 * 60_000 && rec.n >= 10) return true;
  attempts.set(ip, rec && now - rec.t < 5 * 60_000 ? { n: rec.n + 1, t: rec.t } : { n: 1, t: now });
  if (attempts.size > 5000) attempts.clear();
  return false;
}
const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

/** حالة إتاحة المتابعة (تُستخدم لإظهار تنبيه في الصفحة إذا أوقفتها المعلمة) */
export async function GET() {
  try {
    await ensureDb();
    const s = await getAdminSettings();
    return NextResponse.json({ ok: true, enabled: s.parentAccess }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ ok: true, enabled: true }, { headers: NO_STORE });
  }
}

/** بحث ولي الأمر بكود المتابعة */
export async function POST(req: Request) {
  const ip = clientIp(req);
  if (throttled(ip)) {
    return NextResponse.json(
      { ok: false, error: "عدد المحاولات كبير — انتظري خمس دقائق ثم أعيدي المحاولة" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": "300" } },
    );
  }
  const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
  const code = normalizeCode(typeof body?.code === "string" ? body.code : "");
  if (code.length < 4) return NextResponse.json({ ok: false, error: "أدخلي كود المتابعة (6 رموز) كما وصلكِ من المعلمة" }, { headers: NO_STORE });

  try {
    const settings = await getAdminSettings();
    if (!settings.parentAccess) {
      return NextResponse.json(
        { ok: false, error: "ميزة متابعة أولياء الأمور متوقفة حالياً من لوحة المعلمة — راجعيها لإمكانية الوصول" },
        { status: 403, headers: NO_STORE },
      );
    }
    const guardian = await findGuardianByCode(code);
    if (!guardian) {
      return NextResponse.json({ ok: false, error: "الكود غير صحيح — تأكدي من الرموز الستة (حروف لاتينية كبيرة وأرقام)" }, { headers: NO_STORE });
    }
    if (guardian.status === "revoked") {
      return NextResponse.json({ ok: false, error: "تم إيقاف هذا الكود من قبل المعلمة — يرجى التواصل معها" }, { headers: NO_STORE });
    }
    const report = await buildParentReport(guardian.studentName, guardian.section, settings.threshold);
    if (!report) {
      return NextResponse.json(
        { ok: true, empty: true, message: `تم الربط بنجاح مع «${guardian.studentName}»، ولم تُسجّل أي استجابات بعد. ستظهر بيانات المستوى هنا بعد أول نشاط للطالبة في المنصة.` },
        { headers: NO_STORE },
      );
    }
    return NextResponse.json({ ok: true, report, linkedAt: guardian.createdAt, note: guardian.note }, { headers: NO_STORE });
  } catch (err) {
    console.error("[parent] lookup failed", err);
    return NextResponse.json({ ok: false, error: "تعذّر جلب البيانات حالياً — أعيدي المحاولة بعد لحظات" }, { status: 500, headers: NO_STORE });
  }
}
