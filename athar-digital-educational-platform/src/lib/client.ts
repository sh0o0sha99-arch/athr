"use client";

import { useEffect, useState } from "react";
import {
  normalizeName,
  studentKey,
  uid,
  type AnswerItem,
  type PathKind,
  type ResponseInput,
  type ResponseStatus,
  type SheetStatus,
  type SkillBreakdown,
} from "./shared";

/* =================== تخزين آمن (localStorage مع بديل في الذاكرة) ===================
 * بعض المتصفحات أو الإطارات المضمّنة (iframe) تمنع الوصول إلى localStorage،
 * لذلك نحتفظ دائماً بنسخة في الذاكرة حتى لا تتعطل المنصة أو جلسة المعلمة. */

const memory = new Map<string, string>();

function storageGet(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(key);
    if (v !== null) return v;
  } catch {
    /* التخزين غير متاح */
  }
  return memory.get(key) ?? null;
}

function storageSet(key: string, value: string) {
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* التخزين غير متاح أو ممتلئ — تبقى النسخة في الذاكرة */
  }
}

function storageRemove(key: string) {
  memory.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* تجاهل */
  }
}

function read<T>(key: string, fallback: T): T {
  const raw = storageGet(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const write = (key: string, value: unknown) => storageSet(key, JSON.stringify(value));

const K_STUDENT = "athar:student";
const K_PROGRESS = "athar:progress";
const K_OUTBOX = "athar:outbox";
const K_TOKEN = "athar:adminToken";
const K_GUARDIAN = "athar:guardianCodes";
const K_LAST_SEEN = "athar:teacherLastSeen";
const EVT_STUDENT = "athar:student-change";
export const EVT_ADMIN = "athar:admin-change";

/* --------------------------------- الطالبة -------------------------------- */

export type Student = { name: string; section: string };

export function getStudent(): Student | null {
  const s = read<Student | null>(K_STUDENT, null);
  return s && typeof s.name === "string" && s.name && typeof s.section === "string" && s.section ? s : null;
}

export function setStudent(s: Student | null) {
  if (s) write(K_STUDENT, { name: normalizeName(s.name), section: s.section });
  else storageRemove(K_STUDENT);
  window.dispatchEvent(new Event(EVT_STUDENT));
}

export function useStudent() {
  const [student, setState] = useState<Student | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => setState(getStudent());
    sync();
    setReady(true);
    window.addEventListener(EVT_STUDENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVT_STUDENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return { student, ready, save: setStudent };
}

/* ------------------------------ رحلة الوحدة ------------------------------- */

export type TestResult = {
  score: number;
  total: number;
  percent: number;
  breakdown: SkillBreakdown[];
  answers: AnswerItem[];
  at: string;
};

export type SkillProgress = { kind: "basic" | "enrich"; status: ResponseStatus; percent: number | null; at: string };

export type Journey = {
  journeyId: string;
  unitId: string;
  startedAt: string;
  pre?: TestResult;
  recommended?: PathKind;
  path?: PathKind;
  skills: Record<string, SkillProgress>;
  post?: TestResult;
  completedAt?: string;
};

type ProgressStore = Record<string, Record<string, Journey>>;

export function newJourney(unitId: string): Journey {
  return { journeyId: uid("j_"), unitId, startedAt: new Date().toISOString(), skills: {} };
}

export function loadJourneys(s: Student): Record<string, Journey> {
  return read<ProgressStore>(K_PROGRESS, {})[studentKey(s.name, s.section)] ?? {};
}

export function saveJourney(s: Student, j: Journey) {
  const all = read<ProgressStore>(K_PROGRESS, {});
  const key = studentKey(s.name, s.section);
  all[key] = { ...(all[key] ?? {}), [j.unitId]: j };
  write(K_PROGRESS, all);
}

/* ------------------------- صندوق الإرسال والنسخ الاحتياطي ------------------------- */

export type OutboxItem = {
  payload: ResponseInput;
  savedAt: string;
  server: "saved" | "pending";
  sheet: SheetStatus | "unknown";
};

export type SubmitOutcome = { server: boolean; sheet: SheetStatus | "unknown"; message: string; guardianCode?: string };

type ServerReply = {
  ok: boolean;
  error?: string;
  guardianCode?: string;
  sheet?: { status: SheetStatus; message?: string; url?: string; body?: string };
};

/* ------------------------- كود متابعة ولي الأمر ------------------------- */

type CodeStore = Record<string, string>;

export function getGuardianCode(s: Student): string {
  return read<CodeStore>(K_GUARDIAN, {})[studentKey(s.name, s.section)] ?? "";
}

export function storeGuardianCode(s: Student, code: string) {
  if (!code) return;
  const all = read<CodeStore>(K_GUARDIAN, {});
  const key = studentKey(s.name, s.section);
  if (all[key] === code) return;
  all[key] = code;
  write(K_GUARDIAN, all);
  window.dispatchEvent(new Event(EVT_STUDENT));
}

export function getOutbox(): OutboxItem[] {
  return read<OutboxItem[]>(K_OUTBOX, []);
}

function putOutbox(items: OutboxItem[]) {
  write(K_OUTBOX, items.slice(-400));
}

function patchOutbox(ref: string, patch: Partial<OutboxItem>) {
  putOutbox(getOutbox().map((i) => (i.payload.ref === ref ? { ...i, ...patch } : i)));
}

export function pendingOutboxCount() {
  return getOutbox().filter((i) => i.server === "pending").length;
}

/** إرسال مباشر من المتصفح إلى Apps Script (يُستخدم احتياطياً إذا تعذّر على الخادم الوصول) */
export async function browserSheetPost(url: string, body: string) {
  await fetch(url, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body,
  });
}

async function sendToServer(payload: ResponseInput): Promise<SubmitOutcome> {
  const res = await fetch("/api/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({ ok: false }))) as ServerReply;
  if (!res.ok || !data.ok) throw new Error(data.error || "تعذّر الحفظ");
  let sheet: SheetStatus = data.sheet?.status ?? "pending";
  if (sheet === "unreachable" && data.sheet?.url && data.sheet?.body) {
    try {
      await browserSheetPost(data.sheet.url, data.sheet.body);
      sheet = "sent_browser";
      await fetch("/api/responses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark-sent", refs: [payload.ref] }),
      });
    } catch {
      /* تبقى الحالة: تعذّر الوصول */
    }
  }
  patchOutbox(payload.ref, { server: "saved", sheet });
  if (data.guardianCode) {
    const who = getStudent();
    if (who) storeGuardianCode(who, data.guardianCode);
  }
  return { server: true, sheet, message: data.sheet?.message ?? "", guardianCode: data.guardianCode };
}

/** يحفظ نسخة احتياطية محلياً ثم يرسل الاستجابة للمنصة (والتي ترسلها بدورها إلى Google Sheets) */
export async function submitResponse(payload: ResponseInput): Promise<SubmitOutcome> {
  const items = getOutbox();
  items.push({ payload, savedAt: new Date().toISOString(), server: "pending", sheet: "unknown" });
  putOutbox(items);
  try {
    return await sendToServer(payload);
  } catch {
    return {
      server: false,
      sheet: "unknown",
      message: "تم حفظ نسخة احتياطية في جهازكِ وسيُعاد الإرسال تلقائياً عند توفر الاتصال",
    };
  }
}

let flushing = false;
/** إعادة إرسال الاستجابات المحفوظة محلياً التي لم تصل للمنصة */
export async function flushOutbox(): Promise<number> {
  if (flushing || typeof window === "undefined") return 0;
  flushing = true;
  let sent = 0;
  try {
    for (const item of getOutbox().filter((i) => i.server === "pending")) {
      try {
        await sendToServer(item.payload);
        sent++;
      } catch {
        break;
      }
    }
  } finally {
    flushing = false;
  }
  return sent;
}

export type SyncState = { pending: number; offline: boolean };

/**
 * مراقب التوصيل: يعيد إرسال أي استجابة لم تصل تلقائياً كل 20 ثانية،
 * وعند عودة الشبكة أو ظهور الصفحة من جديد، حتى لا تفقد الطالبة عملاً بسبب انقطاع.
 */
export function startOutboxWatcher(onChange: (state: SyncState) => void): () => void {
  const emit = () => onChange({ pending: pendingOutboxCount(), offline: typeof navigator !== "undefined" && navigator.onLine === false });
  const tick = async () => {
    try {
      await flushOutbox();
    } catch {
      /* ستُعاد المحاولة في الدورة التالية */
    }
    emit();
  };
  emit();
  const timer = setInterval(() => void tick(), 20_000);
  const onNetwork = () => void tick();
  const onVisible = () => {
    if (document.visibilityState === "visible") void tick();
  };
  window.addEventListener("online", onNetwork);
  window.addEventListener("offline", emit);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    clearInterval(timer);
    window.removeEventListener("online", onNetwork);
    window.removeEventListener("offline", emit);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

/** يدوياً: إعادة المحاولة الآن */
export async function retryNow(): Promise<number> {
  const n = await flushOutbox();
  return n;
}

/* ----------------------- المعلمة: آخر زيارة (شارة الجديد) ----------------------- */

export function getLastSeen(): number {
  const raw = storageGet(K_LAST_SEEN);
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function markSeen(): number {
  const now = Date.now();
  storageSet(K_LAST_SEEN, String(now));
  return now;
}

/* ============================== جلسة المعلمة ==============================
 * تُرسل جميع طلبات لوحة المعلمة إلى نقطة واحدة (POST /api/admin) ويُرفق رمز
 * الجلسة داخل جسم الطلب + ترويسة مخصّصة + كوكي احتياطي — بدلاً من ترويسة
 * Authorization التي قد تحذفها أو تعترضها بعض الخوادم الوسيطة (Proxy). */

export const getToken = () => storageGet(K_TOKEN) ?? "";

export function setToken(t: string) {
  storageSet(K_TOKEN, t);
  window.dispatchEvent(new Event(EVT_ADMIN));
}

export function clearToken() {
  storageRemove(K_TOKEN);
  window.dispatchEvent(new Event(EVT_ADMIN));
}

export class AuthError extends Error {}

export type AdminAction =
  | "check"
  | "bootstrap"
  | "review"
  | "delete-response"
  | "delete-all"
  | "save-units"
  | "reset-units"
  | "save-settings"
  | "test-sheet"
  | "sync"
  | "mark-sent"
  | "password"
  | "guardians"
  | "guardian-create"
  | "guardian-status"
  | "guardian-rotate"
  | "guardian-delete"
  | "notify-test"
  | "logout";

type RpcReply = { ok?: boolean; error?: string; code?: string; token?: string };

async function rpc(action: string, payload: Record<string, unknown>): Promise<RpcReply & Record<string, unknown>> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`/api/admin?a=${encodeURIComponent(action)}&_=${Date.now()}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Athar-Client": "1",
        ...(token ? { "X-Athar-Token": token } : {}),
      },
      body: JSON.stringify({ ...payload, action, token }),
      cache: "no-store",
      credentials: "same-origin",
    });
  } catch {
    throw new Error("تعذّر الاتصال بالخادم — تحققي من اتصال الإنترنت ثم أعيدي المحاولة");
  }
  const text = await res.text();
  let data: (RpcReply & Record<string, unknown>) | null = null;
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object") data = parsed as RpcReply & Record<string, unknown>;
  } catch {
    data = null;
  }
  if (!data) throw new Error(`تعذّر قراءة استجابة الخادم (HTTP ${res.status}) — أعيدي المحاولة بعد لحظات`);
  return data;
}

/** استدعاء إجراء في لوحة المعلمة */
export async function adminCall<T>(action: AdminAction, payload: Record<string, unknown> = {}): Promise<T> {
  const data = await rpc(action, payload);
  if (data.code === "auth") {
    clearToken();
    throw new AuthError(data.error || "انتهت الجلسة، يرجى تسجيل الدخول مجدداً");
  }
  if (!data.ok) throw new Error(data.error || "حدث خطأ غير متوقع");
  return data as T;
}

/** تسجيل دخول المعلمة */
export async function adminLogin(password: string): Promise<void> {
  const data = await rpc("login", { password });
  if (!data.ok || typeof data.token !== "string") throw new Error(data.error || "كلمة المرور غير صحيحة");
  setToken(data.token);
}

/** تسجيل الخروج (يحذف الرمز والكوكي) */
export async function adminLogout(): Promise<void> {
  try {
    await rpc("logout", {});
  } catch {
    /* تجاهل */
  }
  clearToken();
}

/** التحقق من رابط Apps Script من المتصفح عبر JSONP (doGet مع callback) */
export function jsonpPing(url: string, timeoutMs = 12000): Promise<boolean> {
  return new Promise((resolve) => {
    const cb = `__atharPing_${Date.now()}`;
    const w = window as unknown as Record<string, unknown>;
    const script = document.createElement("script");
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = (ok: boolean) => {
      delete w[cb];
      script.remove();
      if (timer) clearTimeout(timer);
      resolve(ok);
    };
    timer = setTimeout(() => done(false), timeoutMs);
    w[cb] = (data: { ok?: boolean } | undefined) => done(Boolean(data?.ok));
    script.src = `${url}${url.includes("?") ? "&" : "?"}callback=${cb}`;
    script.onerror = () => done(false);
    document.body.appendChild(script);
  });
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "حدث خطأ غير متوقع");

/* ------------------- مساعدة كلمة المرور (لوحة المفاتيح العربية) ------------------- */

export const hasArabic = (s: string) => /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(s);
