"use client";

import { useState } from "react";
import { CheckCircle2, Copy, FileSpreadsheet, HardDrive, KeyRound, Link2, RefreshCw, Save, Send, Settings, ShieldCheck, Trash2 } from "lucide-react";
import { adminCall, browserSheetPost, errorMessage, jsonpPing } from "@/lib/client";
import {
  APPS_SCRIPT_CODE,
  NOTIFY_MODES,
  SHEET_TAB_NAME,
  TEST_TAB_NAME,
  cn,
  type AdminSettings,
  type ResponseRecord,
  type SheetStatus,
} from "@/lib/shared";
import { ClayIcon, Spinner, useConfirm } from "../ui";

type Msg = { ok: boolean | null; text: string } | null;

function MsgLine({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p
      className={cn(
        "rounded-xl px-3 py-2.5 text-sm font-medium leading-7",
        msg.ok === true ? "bg-emerald-50 text-emerald-800" : msg.ok === false ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-900",
      )}
    >
      {msg.text}
    </p>
  );
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export function SettingsPanel({
  settings,
  responses,
  onSaved,
  onReload,
}: {
  settings: AdminSettings;
  responses: ResponseRecord[];
  onSaved: (s: AdminSettings) => void;
  onReload: () => void;
}) {
  const [url, setUrl] = useState(settings.sheetUrl);
  const [busy, setBusy] = useState("");
  const [sheetMsg, setSheetMsg] = useState<Msg>(null);
  const [copied, setCopied] = useState(false);
  const [sectionsText, setSectionsText] = useState(settings.sections.join("\n"));
  const [threshold, setThreshold] = useState(String(settings.threshold));
  const [teacherName, setTeacherName] = useState(settings.teacherName);
  const [genMsg, setGenMsg] = useState<Msg>(null);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwMsg, setPwMsg] = useState<Msg>(null);
  const [notify, setNotify] = useState({ mode: settings.notifyMode, token: settings.telegramToken, chat: settings.telegramChatId });
  const [notifyMsg, setNotifyMsg] = useState<Msg>(null);
  const [dangerMsg, setDangerMsg] = useState<Msg>(null);

  const { confirm, dialog } = useConfirm();
  const pending = responses.filter((r) => r.sheetStatus !== "sent" && r.sheetStatus !== "sent_browser").length;
  const trimmed = url.trim();
  const looksValid = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec\/?$/.test(trimmed);

  async function saveUrl() {
    setBusy("save");
    setSheetMsg(null);
    try {
      const r = await adminCall<{ settings: AdminSettings }>("save-settings", { sheetUrl: trimmed });
      onSaved(r.settings);
      setSheetMsg({ ok: true, text: trimmed ? "تم حفظ رابط Google Sheets ✓ — ستُرسل استجابات الطالبات إليه تلقائياً." : "تم إلغاء ربط Google Sheets." });
    } catch (e) {
      setSheetMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  async function testUrl() {
    setBusy("test");
    setSheetMsg(null);
    try {
      const r = await adminCall<{ status: SheetStatus; message: string; url?: string; body?: string }>("test-sheet", { url: trimmed });
      if (r.status === "sent") {
        setSheetMsg({ ok: true, text: r.message });
      } else if (r.status === "unreachable" && r.url && r.body) {
        const pinged = await jsonpPing(r.url);
        try {
          await browserSheetPost(r.url, r.body);
        } catch {
          /* تجاهل */
        }
        setSheetMsg(
          pinged
            ? { ok: true, text: `✓ تم التحقق من الرابط عبر المتصفح وإرسال صف اختبار إلى ورقة «${TEST_TAB_NAME}». (الخادم لا يصل إلى Google مباشرة، لذا سيتم الإرسال عبر متصفحات الطالبات تلقائياً)` }
            : { ok: null, text: `أُرسل طلب اختبار من المتصفح — تحققي من ظهور صف جديد في ورقة «${TEST_TAB_NAME}». إن لم يظهر، راجعي خطوات النشر وصلاحية «أي شخص».` },
        );
      } else {
        setSheetMsg({ ok: false, text: r.message });
      }
    } catch (e) {
      setSheetMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  async function syncNow() {
    setBusy("sync");
    setSheetMsg(null);
    try {
      const r = await adminCall<{ status: SheetStatus; message: string; count: number; ids: number[]; url?: string; body?: string }>("sync");
      if (r.status === "unreachable" && r.url && r.body) {
        await browserSheetPost(r.url, r.body);
        await adminCall("mark-sent", { ids: r.ids });
        setSheetMsg({ ok: true, text: `تمت مزامنة ${r.count} استجابة عبر المتصفح ✓` });
      } else if (r.status === "sent") {
        setSheetMsg({ ok: true, text: r.count ? `تمت مزامنة ${r.count} استجابة مع Google Sheets ✓` : r.message });
      } else {
        setSheetMsg({ ok: false, text: r.message });
      }
      onReload();
    } catch (e) {
      setSheetMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  async function saveGeneral() {
    setBusy("general");
    setGenMsg(null);
    try {
      const th = Number(threshold);
      const r = await adminCall<{ settings: AdminSettings }>("save-settings", {
        sections: sectionsText.split("\n").map((s) => s.trim()).filter(Boolean),
        threshold: Number.isFinite(th) ? th : settings.threshold,
        teacherName,
      });
      onSaved(r.settings);
      setSectionsText(r.settings.sections.join("\n"));
      setThreshold(String(r.settings.threshold));
      setGenMsg({ ok: true, text: "تم حفظ الإعدادات العامة ✓" });
    } catch (e) {
      setGenMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  async function saveNotify() {
    setBusy("notify");
    setNotifyMsg(null);
    try {
      const r = await adminCall<{ settings: AdminSettings }>("save-settings", {
        notifyMode: notify.mode,
        telegramToken: notify.token.trim(),
        telegramChatId: notify.chat.trim(),
      });
      onSaved(r.settings);
      setNotifyMsg({ ok: true, text: "تم حفظ إعدادات الإشعارات ✓" });
    } catch (e) {
      setNotifyMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  async function testNotify() {
    setBusy("notify-test");
    setNotifyMsg(null);
    try {
      const r = await adminCall<{ success?: boolean; message?: string }>("notify-test");
      setNotifyMsg({ ok: Boolean(r.success), text: r.message ?? "تعذّر الاختبار" });
    } catch (e) {
      setNotifyMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  async function changePassword() {
    setPwMsg(null);
    if (pw.next.length < 6) return setPwMsg({ ok: false, text: "كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف" });
    if (pw.next !== pw.confirm) return setPwMsg({ ok: false, text: "تأكيد كلمة المرور غير مطابق" });
    setBusy("pw");
    try {
      await adminCall("password", { current: pw.current, next: pw.next });
      setPw({ current: "", next: "", confirm: "" });
      setPwMsg({ ok: true, text: "تم تغيير كلمة المرور بنجاح ✓" });
    } catch (e) {
      setPwMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  async function deleteAll() {
    const ok = await confirm({
      title: "حذف جميع الاستجابات",
      message: `سيتم حذف جميع استجابات الطالبات (${responses.length}) من المنصة نهائياً، ولن تتأثر بيانات Google Sheets. يُنصح بتصدير CSV أولاً. هل أنتِ متأكدة؟`,
      confirmLabel: "حذف الكل نهائياً",
      danger: true,
    });
    if (!ok) return;
    setBusy("danger");
    try {
      await adminCall("delete-all");
      setDangerMsg({ ok: true, text: "تم حذف جميع الاستجابات." });
      onReload();
    } catch (e) {
      setDangerMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1.1fr_1fr]">
      {dialog}
      <div className="space-y-6">
        {/* ربط Google Sheets */}
        <section className="clay-card space-y-4 p-6">
          <div className="flex items-center gap-3">
            <ClayIcon icon={FileSpreadsheet} />
            <div className="flex-1">
              <h3 className="font-display text-xl font-semibold text-deep">ربط الاستجابات بـ Google Sheets</h3>
              <p className="text-sm text-plum/75">رابط Google Apps Script Web App لاستقبال استجابات الطالبات في ورقة «{SHEET_TAB_NAME}».</p>
            </div>
            <span className={cn("chip border", settings.sheetConfigured ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800")}>
              {settings.sheetConfigured ? "مربوط ✓" : "غير مربوط"}
            </span>
          </div>
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-plum">
              <Link2 size={15} /> رابط تطبيق الويب (ينتهي بـ ‎/exec)
            </span>
            <input
              dir="ltr"
              className="clay-input text-left font-mono text-sm"
              placeholder="https://script.google.com/macros/s/XXXXXXXX/exec"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            {trimmed && !looksValid && (
              <span className="mt-1 block text-xs font-medium text-amber-700">
                تنبيه: الرابط لا يطابق الصيغة المعتادة (https://script.google.com/macros/s/.../exec)
              </span>
            )}
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="clay-btn-soft clay-btn-sm" onClick={testUrl} disabled={!trimmed || busy !== ""}>
              {busy === "test" ? <Spinner /> : <Send size={15} />} اختبار الاتصال
            </button>
            <button type="button" className="clay-btn clay-btn-sm" onClick={saveUrl} disabled={busy !== ""}>
              {busy === "save" ? <Spinner /> : <Save size={15} />} حفظ الرابط
            </button>
            <button type="button" className="clay-btn-soft clay-btn-sm" onClick={syncNow} disabled={!settings.sheetConfigured || busy !== ""}>
              {busy === "sync" ? <Spinner /> : <RefreshCw size={15} />} مزامنة غير المرسل ({pending})
            </button>
          </div>
          <MsgLine msg={sheetMsg} />
          <div className="flex items-start gap-3 rounded-2xl bg-lilac-50 p-4 text-sm leading-7 text-plum ring-1 ring-lilac/50">
            <HardDrive size={18} className="mt-1 shrink-0" />
            <p>
              تُحفظ كل استجابة في قاعدة بيانات المنصة، مع نسخة احتياطية محلية في متصفح الطالبة (localStorage). إذا لم يُربط الشيت بعد، يمكنكِ
              لاحقاً الضغط على «مزامنة غير المرسل» لإرسال جميع الاستجابات السابقة دفعة واحدة دون تكرار.
            </p>
          </div>
        </section>

        {/* الإعدادات العامة */}
        <section className="clay-card space-y-4 p-6">
          <div className="flex items-center gap-3">
            <ClayIcon icon={Settings} tone="mauve" />
            <h3 className="font-display text-xl font-semibold text-deep">الإعدادات العامة</h3>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold text-plum">الصفوف / الشعب (كل سطر شعبة)</span>
            <textarea className="clay-input leading-7" rows={5} value={sectionsText} onChange={(e) => setSectionsText(e.target.value)} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold text-plum">حد الإتقان (%)</span>
              <input type="number" min={1} max={100} className="clay-input" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
              <span className="mt-1 block text-[11px] text-mauve">يُوصى بالمسار الإثرائي عند تحقيقه في الاختبار القبلي</span>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold text-plum">اسم المعلمة في التقارير</span>
              <input className="clay-input" value={teacherName} onChange={(e) => setTeacherName(e.target.value)} />
            </label>
          </div>
          <MsgLine msg={genMsg} />
          <button type="button" className="clay-btn clay-btn-sm" onClick={saveGeneral} disabled={busy !== ""}>
            {busy === "general" ? <Spinner /> : <Save size={15} />} حفظ الإعدادات
          </button>
        </section>

        {/* إشعارات وصول الاستجابات */}
        <section className="clay-card space-y-4 p-6">
          <div className="flex items-center gap-3">
            <ClayIcon icon={Send} tone="mauve" />
            <div className="flex-1">
              <h3 className="font-display text-xl font-semibold text-deep">وصول الاستجابات وإشعارات فورية</h3>
              <p className="text-sm text-plum/75">كل استجابة تُحفظ في المنصة مباشرة، ويمكن أن يصلكِ تنبيه فوري على تيليجرام.</p>
            </div>
          </div>
          <ul className="space-y-2 text-sm leading-7 text-deep">
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" /> الحفظ في المنصة يتم دائماً (حتى بدون ربط الشيت أو وجود الإنترنت عند الطالبة).
            </li>
            <li className="flex items-center gap-2">
              <Spinner className="text-amber-500" /> إذا انقطع الاتصال عند الإرسال، تُحفظ نسخة في جهاز الطالبة وتُعاد المحاولة تلقائياً كل 20 ثانية
              وعند عودة الشبكة.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" /> يمكنكِ متابعة الجديد في تبويب «الاستجابات والأعمال» (شارة «جديد») أو ضبط إشعار
              فوري أدناه.
            </li>
          </ul>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold text-plum">متى يصلكِ التنبيه؟</span>
            <select className="clay-input" value={notify.mode} onChange={(e) => setNotify({ ...notify, mode: e.target.value as AdminSettings["notifyMode"] })}>
              {NOTIFY_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label} — {m.hint}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold text-plum">توكن بوت تيليجرام (اختياري)</span>
              <input dir="ltr" className="clay-input text-left font-mono text-sm" placeholder="123456:AAH..." value={notify.token} onChange={(e) => setNotify({ ...notify, token: e.target.value })} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold text-plum">معرّف الدردشة Chat ID</span>
              <input dir="ltr" className="clay-input text-left font-mono text-sm" placeholder="123456789" value={notify.chat} onChange={(e) => setNotify({ ...notify, chat: e.target.value })} />
            </label>
          </div>
          <p className="rounded-xl bg-lilac-50 p-3 text-xs leading-6 text-plum/85 ring-1 ring-lilac/50">
            للإنشاء: ابحثي في تيليجرام عن @BotFather ← /newbot وانسخي التوكن، ثم افتحي البوت واضغطي Start وأرسلي أي رسالة، واحصلي على معرّف الدردشة
            من @userinfobot. كلا الحقلين اختياريان، ودونهما تعمل الاستجابات بشكل طبيعي.
          </p>
          <MsgLine msg={notifyMsg} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="clay-btn clay-btn-sm" onClick={saveNotify} disabled={busy !== ""}>
              {busy === "notify" ? <Spinner /> : <Save size={15} />} حفظ الإشعارات
            </button>
            <button type="button" className="clay-btn-soft clay-btn-sm" onClick={testNotify} disabled={!notify.token.trim() || !notify.chat.trim() || busy !== ""}>
              {busy === "notify-test" ? <Spinner /> : <Send size={15} />} إرسال رسالة تجريبية
            </button>
          </div>
        </section>

        {/* الأمان */}
        <section className="clay-card space-y-4 p-6">
          <div className="flex items-center gap-3">
            <ClayIcon icon={ShieldCheck} />
            <h3 className="font-display text-xl font-semibold text-deep">تغيير كلمة مرور لوحة المعلمة</h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input type="password" dir="ltr" className="clay-input" placeholder="الحالية" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
            <input type="password" dir="ltr" className="clay-input" placeholder="الجديدة" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            <input type="password" dir="ltr" className="clay-input" placeholder="تأكيد الجديدة" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </div>
          <MsgLine msg={pwMsg} />
          <button type="button" className="clay-btn-soft clay-btn-sm" onClick={changePassword} disabled={busy !== "" || !pw.current || !pw.next}>
            {busy === "pw" ? <Spinner /> : <KeyRound size={15} />} تحديث كلمة المرور
          </button>
        </section>

        <section className="clay-card space-y-3 border-rose-200 p-6">
          <h3 className="font-display text-lg font-semibold text-rose-800">منطقة الحذف</h3>
          <p className="text-sm text-plum/75">حذف جميع الاستجابات من المنصة (مثلاً عند بداية فصل دراسي جديد). يُنصح بتصدير CSV أولاً.</p>
          <MsgLine msg={dangerMsg} />
          <button type="button" className="clay-btn-soft clay-btn-danger clay-btn-sm" onClick={deleteAll} disabled={busy !== ""}>
            {busy === "danger" ? <Spinner /> : <Trash2 size={15} />} حذف جميع الاستجابات
          </button>
        </section>
      </div>

      {/* دليل الربط */}
      <section className="clay-card space-y-4 p-6 xl:sticky xl:top-24">
        <div className="flex items-center gap-3">
          <ClayIcon icon={CheckCircle2} tone="lilac" />
          <h3 className="font-display text-xl font-semibold text-deep">خطوات إنشاء رابط Google Apps Script</h3>
        </div>
        <ol className="space-y-2.5 text-sm leading-7 text-deep">
          {[
            "أنشئي ملف Google Sheets جديداً (مثلاً: «سجل أثر»).",
            "من القائمة العلوية: الإضافات (Extensions) ← Apps Script.",
            "احذفي أي كود موجود، والصقي الكود أدناه ثم احفظي.",
            "اضغطي نشر (Deploy) ← نشر جديد (New deployment) ← النوع: تطبيق ويب (Web app).",
            "التنفيذ باسم: أنا (Me) — من يمكنه الوصول: أي شخص (Anyone)، ثم نشر وامنحي الأذونات المطلوبة.",
            "انسخي «رابط تطبيق الويب» المنتهي بـ ‎/exec والصقيه في الحقل، ثم «اختبار الاتصال» و«حفظ الرابط».",
          ].map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="clay-icon grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold">
                <span className="relative z-10">{i + 1}</span>
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <div className="overflow-hidden rounded-2xl ring-1 ring-lilac/70">
          <div className="flex items-center justify-between bg-orchid px-4 py-2 text-blush">
            <span className="text-xs font-bold" dir="ltr">
              Code.gs
            </span>
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold hover:bg-white/25"
              onClick={async () => {
                const ok = await copyText(APPS_SCRIPT_CODE);
                setCopied(ok);
                setTimeout(() => setCopied(false), 2500);
              }}
            >
              <Copy size={13} /> {copied ? "تم النسخ ✓" : "نسخ الكود"}
            </button>
          </div>
          <pre dir="ltr" className="max-h-[420px] overflow-auto bg-[#46334a] p-4 text-left font-mono text-[12px] leading-6 text-[#f3e9f5]">
            {APPS_SCRIPT_CODE}
          </pre>
        </div>
        <p className="text-xs leading-6 text-mauve">
          يضيف الكود رؤوس الأعمدة تلقائياً (الاسم، الشعبة، الوحدة، نوع المسار، المهارة، الأعمال والروابط، الإجابات، الدرجة وحالة الإنجاز، القبلي
          والبعدي ومقدار التحسن) ويمنع تكرار الصفوف عبر رقم المرجع.
        </p>
      </section>
    </div>
  );
}
