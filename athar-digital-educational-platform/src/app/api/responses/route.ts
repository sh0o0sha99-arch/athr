import { ensureGuardianCode, forwardRecords, markSheetByRefs, notifyNewResponse, parseResponseInput, saveResponse } from "@/lib/server";

export const dynamic = "force-dynamic";

/** استقبال استجابات الطالبات: حفظ في قاعدة البيانات ثم إرسال إلى Google Sheets (إن كان مربوطاً) */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "صيغة الطلب غير صحيحة" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ ok: false, error: "صيغة الطلب غير صحيحة" }, { status: 400 });
  }
  const b = body as Record<string, unknown>;

  try {
    if (b.action === "mark-sent") {
      const refs = Array.isArray(b.refs) ? b.refs.filter((r): r is string => typeof r === "string").slice(0, 500) : [];
      await markSheetByRefs(refs, "sent_browser");
      return Response.json({ ok: true });
    }

    const parsed = parseResponseInput(b);
    if (!parsed.ok) return Response.json({ ok: false, error: parsed.error }, { status: 400 });

    const { record, created } = await saveResponse(parsed.value);
    const alreadySent = record.sheetStatus === "sent" || record.sheetStatus === "sent_browser";
    const sheet =
      created || !alreadySent ? await forwardRecords([record]) : { status: record.sheetStatus, message: "تم الإرسال مسبقاً" };

    /* كود متابعة ولي الأمر + إشعار فوري للمعلمة (لا يعطّلان إرسال الطالبة) */
    let guardianCode = "";
    try {
      guardianCode = await ensureGuardianCode(parsed.value.studentName, parsed.value.section);
    } catch {
      /* يتوفّر عبر لوحة المعلمة */
    }
    if (created) void notifyNewResponse(parsed.value);

    return Response.json({ ok: true, id: record.id, ref: record.ref, sheet, guardianCode });
  } catch (err) {
    console.error("[responses] save failed", err);
    return Response.json({ ok: false, error: "تعذّر حفظ الاستجابة حالياً" }, { status: 500 });
  }
}
