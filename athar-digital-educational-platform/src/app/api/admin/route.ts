import {
  adminCookie,
  createAdminToken,
  createGuardian,
  deleteAllResponses,
  deleteGuardian,
  deleteResponse,
  getAdminSettings,
  getUnits,
  isAdminRequest,
  listGuardians,
  listResponses,
  markSheet,
  postToSheet,
  replaceUnits,
  resetUnits,
  reviewResponse,
  rotateGuardianCode,
  sendTestNotification,
  setPassword,
  setGuardianStatus,
  syncPending,
  testSheetBody,
  updateSettings,
  verifyPassword,
} from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * نقطة واحدة لجميع إجراءات لوحة المعلمة (RPC عبر POST).
 * - الرمز يُرسل داخل جسم الطلب، فلا يتأثر بالخوادم الوسيطة التي تحذف ترويسة Authorization.
 * - جميع الردود غير قابلة للتخزين المؤقت (no-store).
 * - أخطاء الجلسة تُعاد بالرمز code:"auth" مع HTTP 200 حتى لا تعترضها الخوادم الوسيطة.
 */

const NO_STORE = { "Cache-Control": "no-store, no-cache, max-age=0, must-revalidate", Pragma: "no-cache" };

function reply(data: Record<string, unknown>, status = 200, cookie?: string) {
  const headers = new Headers(NO_STORE);
  if (cookie) headers.append("Set-Cookie", cookie);
  return Response.json(data, { status, headers });
}

const fail = (error: string, extra: Record<string, unknown> = {}) => reply({ ok: false, error, ...extra });

export async function GET() {
  return reply({ ok: true, service: "athar-admin", hint: "use POST" });
}

export async function POST(req: Request) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return fail("صيغة الطلب غير صحيحة");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("صيغة الطلب غير صحيحة");
  const b = raw as Record<string, unknown>;
  const action = typeof b.action === "string" ? b.action : "";

  try {
    /* ------------------------- إجراءات لا تتطلب جلسة ------------------------- */
    if (action === "login") {
      const password = typeof b.password === "string" ? b.password : "";
      if (!password || !(await verifyPassword(password))) {
        await new Promise((r) => setTimeout(r, 400));
        return fail("كلمة المرور غير صحيحة");
      }
      const token = await createAdminToken();
      return reply({ ok: true, token }, 200, adminCookie(token));
    }
    if (action === "logout") {
      return reply({ ok: true }, 200, adminCookie(null));
    }

    /* ---------------------------- التحقق من الجلسة ---------------------------- */
    if (!(await isAdminRequest(req, b))) {
      return fail("انتهت الجلسة أو لم يتم تسجيل الدخول — يرجى إدخال كلمة المرور", { code: "auth" });
    }

    switch (action) {
      case "check":
        return reply({ ok: true });

      case "bootstrap": {
        const [responses, units, settings] = await Promise.all([listResponses(), getUnits(), getAdminSettings()]);
        return reply({ ok: true, responses, units, settings });
      }

      case "review": {
        const id = Number(b.id);
        if (!Number.isInteger(id)) return fail("معرّف غير صحيح");
        let score: number | null = null;
        if (b.teacherScore !== null && b.teacherScore !== undefined && b.teacherScore !== "") {
          const n = Math.round(Number(b.teacherScore));
          if (!Number.isFinite(n)) return fail("الدرجة غير صحيحة");
          score = Math.max(0, Math.min(100, n));
        }
        const note = typeof b.teacherNote === "string" ? b.teacherNote.trim().slice(0, 2000) || null : null;
        const record = await reviewResponse(id, score, note);
        if (!record) return fail("الاستجابة غير موجودة");
        return reply({ ok: true, response: record });
      }

      case "delete-response": {
        const id = Number(b.id);
        if (!Number.isInteger(id)) return fail("معرّف غير صحيح");
        await deleteResponse(id);
        return reply({ ok: true });
      }

      case "delete-all":
        await deleteAllResponses();
        return reply({ ok: true });

      case "save-units": {
        if (!Array.isArray(b.units)) return fail("بيانات الوحدات غير صحيحة");
        return reply({ ok: true, units: await replaceUnits(b.units) });
      }

      case "reset-units":
        return reply({ ok: true, units: await resetUnits() });

      case "save-settings": {
        if (typeof b.sheetUrl === "string" && b.sheetUrl.trim() && !/^https:\/\//i.test(b.sheetUrl.trim())) {
          return fail("رابط تطبيق الويب يجب أن يبدأ بـ https://");
        }
        return reply({ ok: true, settings: await updateSettings(b) });
      }

      case "test-sheet": {
        const url = typeof b.url === "string" && b.url.trim() ? b.url.trim() : (await getAdminSettings()).sheetUrl;
        if (!url) return reply({ ok: false, status: "not_configured", message: "يرجى إدخال رابط تطبيق الويب أولاً", error: "يرجى إدخال رابط تطبيق الويب أولاً" });
        if (!/^https:\/\//i.test(url)) return reply({ ok: false, status: "failed", message: "الرابط يجب أن يبدأ بـ https://", error: "الرابط يجب أن يبدأ بـ https://" });
        const body = testSheetBody();
        const res = await postToSheet(url, body);
        if (res.ok) {
          return reply({ ok: true, status: "sent", message: "تم الاتصال بنجاح ✓ وأُضيف صف اختبار في ورقة «اختبار الاتصال»" });
        }
        // نعيد ok:true هنا حتى تعرض الواجهة رسالة التشخيص بدلاً من رسالة خطأ عامة
        return reply({
          ok: true,
          tested: false,
          status: res.reachable ? "failed" : "unreachable",
          message: res.message,
          url: res.reachable ? undefined : url,
          body: res.reachable ? undefined : body,
        });
      }

      case "sync":
        return reply({ ok: true, ...(await syncPending()) });

      case "mark-sent": {
        const ids = Array.isArray(b.ids) ? b.ids.map((x) => Number(x)).filter((x) => Number.isInteger(x)).slice(0, 1000) : [];
        await markSheet(ids, "sent_browser");
        return reply({ ok: true });
      }

      case "password": {
        const current = typeof b.current === "string" ? b.current : "";
        const next = typeof b.next === "string" ? b.next : "";
        if (!(await verifyPassword(current))) return fail("كلمة المرور الحالية غير صحيحة");
        if (next.trim().length < 6) return fail("كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف");
        await setPassword(next.trim());
        return reply({ ok: true });
      }

      /* ---------------------------- أولياء الأمور ---------------------------- */
      case "guardians":
        return reply({ ok: true, guardians: await listGuardians() });

      case "guardian-create": {
        const name = typeof b.studentName === "string" ? b.studentName : "";
        const section = typeof b.section === "string" ? b.section : "";
        if (name.trim().length < 3 || !section.trim()) return fail("اكتبي اسم الطالبة كاملاً واختاري الشعبة");
        const record = await createGuardian(name, section, typeof b.note === "string" ? b.note : null);
        return record ? reply({ ok: true, guardian: record }) : fail("تعذّر إنشاء الربط");
      }

      case "guardian-status": {
        const id = Number(b.id);
        const status = b.status === "revoked" ? "revoked" : "active";
        if (!Number.isInteger(id)) return fail("معرّف غير صحيح");
        const record = await setGuardianStatus(id, status);
        return record ? reply({ ok: true, guardian: record }) : fail("الربط غير موجود");
      }

      case "guardian-rotate": {
        const id = Number(b.id);
        if (!Number.isInteger(id)) return fail("معرّف غير صحيح");
        const record = await rotateGuardianCode(id);
        return record ? reply({ ok: true, guardian: record }) : fail("تعذّر توليد كود جديد، أعيدي المحاولة");
      }

      case "guardian-delete": {
        const id = Number(b.id);
        if (!Number.isInteger(id)) return fail("معرّف غير صحيح");
        await deleteGuardian(id);
        return reply({ ok: true });
      }

      case "notify-test": {
        const r = await sendTestNotification();
        return reply({ ok: true, success: r.ok, message: r.message });
      }

      default:
        return fail("إجراء غير معروف");
    }
  } catch (err) {
    console.error("[admin] action failed:", action, err);
    return reply({ ok: false, error: "حدث خطأ في الخادم — أعيدي المحاولة بعد لحظات" }, 500);
  }
}
