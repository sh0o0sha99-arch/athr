import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { asc, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { guardians, responses, settings, units } from "@/db/schema";
import { buildJourneys } from "./analytics";
import { DEFAULT_UNITS } from "./curriculum";
import {
  DEFAULT_SECTIONS,
  DEFAULT_TEACHER,
  DEFAULT_THRESHOLD,
  PATHS,
  PATH_LABELS,
  SHEET_TAB_NAME,
  STAGES,
  STAGE_LABELS,
  STATUSES,
  STATUS_LABELS,
  TEST_TAB_NAME,
  UNIT_ICONS,
  WIDGETS,
  answersToText,
  formatDateTime,
  normalizeName,
  pct,
  relativeGain,
  safeCell,
  signed,
  studentKey,
  type GuardianRecord,
  type GuardianStatus,
  type AdminSettings,
  type NotifyMode,
  type ParentLevel,
  type ParentReport,
  type ParentUnitReport,
  LEVEL_COPY,
  type AnswerItem,
  type BasicSkill,
  type EnrichSkill,
  type MCQ,
  type MatchPair,
  type PathKind,
  type PublicSettings,
  type ResponseInput,
  type ResponsePath,
  type ResponseRecord,
  type ResponseStatus,
  type SheetStatus,
  type SkillBreakdown,
  type Stage,
  type Unit,
  type WidgetKind,
} from "./shared";

/* =============================== Bootstrap =============================== */

let bootPromise: Promise<void> | null = null;

/** ينشئ الجداول (إن لم توجد) ويضيف المحتوى الافتراضي مرة واحدة */
export function ensureDb(): Promise<void> {
  if (!bootPromise) {
    bootPromise = bootstrap().catch((err) => {
      bootPromise = null;
      throw err;
    });
  }
  return bootPromise;
}

async function bootstrap() {
  await db.execute(
    sql.raw(`CREATE TABLE IF NOT EXISTS "settings" (
      "key" text PRIMARY KEY NOT NULL,
      "value" jsonb,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    )`),
  );
  await db.execute(
    sql.raw(`CREATE TABLE IF NOT EXISTS "units" (
      "id" text PRIMARY KEY NOT NULL,
      "sort_order" integer DEFAULT 0 NOT NULL,
      "title" text NOT NULL,
      "description" text DEFAULT '' NOT NULL,
      "icon" text DEFAULT 'computer' NOT NULL,
      "basic_skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "enrich_skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    )`),
  );
  await db.execute(
    sql.raw(`CREATE TABLE IF NOT EXISTS "responses" (
      "id" serial PRIMARY KEY NOT NULL,
      "ref" text NOT NULL,
      "journey_id" text NOT NULL,
      "student_name" text NOT NULL,
      "section" text NOT NULL,
      "unit_id" text NOT NULL,
      "unit_title" text NOT NULL,
      "path" text NOT NULL,
      "stage" text NOT NULL,
      "skill_id" text,
      "skill_title" text,
      "answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "work_type" text,
      "work_link" text,
      "work_description" text,
      "score" integer,
      "max_score" integer,
      "percent" integer,
      "status" text NOT NULL,
      "breakdown" jsonb,
      "recommended_path" text,
      "pre_percent" integer,
      "post_percent" integer,
      "improvement" integer,
      "teacher_score" integer,
      "teacher_note" text,
      "sheet_status" text DEFAULT 'pending' NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      CONSTRAINT "responses_ref_unique" UNIQUE("ref")
    )`),
  );
  await db.execute(
    sql.raw(`CREATE TABLE IF NOT EXISTS "guardians" (
      "id" serial PRIMARY KEY NOT NULL,
      "key" text NOT NULL,
      "code" text NOT NULL,
      "student_name" text NOT NULL,
      "section" text NOT NULL,
      "status" text DEFAULT 'active' NOT NULL,
      "source" text DEFAULT 'auto' NOT NULL,
      "note" text,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
      CONSTRAINT "guardians_key_unique" UNIQUE("key"),
      CONSTRAINT "guardians_code_unique" UNIQUE("code")
    )`),
  );

  const seeded = await readSetting("units_seeded");
  if (seeded !== true) {
    const existing = await db.select({ id: units.id }).from(units).limit(1);
    if (existing.length === 0) {
      await db.insert(units).values(DEFAULT_UNITS.map(unitToRow)).onConflictDoNothing();
    }
    await writeSetting("units_seeded", true);
  }
}

async function readSetting(key: string): Promise<unknown> {
  const rows = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).limit(1);
  return rows[0]?.value;
}

async function writeSetting(key: string, value: unknown) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

/* =============================== Settings ================================ */

export async function getAdminSettings(): Promise<AdminSettings> {
  await ensureDb();
  const rows = await db
    .select()
    .from(settings)
    .where(
      inArray(settings.key, [
        "sheet_url",
        "sections",
        "threshold",
        "teacher_name",
        "parent_access",
        "telegram_token",
        "telegram_chat_id",
        "notify_mode",
      ]),
    );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  /* أعمدة jsonb تحوّل النصوص الرقمية (مثل Telegram Chat ID) إلى أرقام عند القراءة — نُوحّد النوع */
  const asStr = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : "");
  const rawUrl = map.get("sheet_url");
  const sheetUrl = asStr(rawUrl).trim();
  const rawSections = map.get("sections");
  const sections = Array.isArray(rawSections)
    ? rawSections.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    : [];
  const th = map.get("threshold");
  const tn = map.get("teacher_name");
  const pa = map.get("parent_access");
  const tg = asStr(map.get("telegram_token"));
  const tc = asStr(map.get("telegram_chat_id"));
  const nm = map.get("notify_mode");
  const notifyMode: NotifyMode = nm === "all" || nm === "projects" || nm === "off" || nm === "milestones" ? nm : "milestones";
  return {
    sheetUrl,
    sheetConfigured: sheetUrl.length > 0,
    sections: sections.length ? sections : DEFAULT_SECTIONS,
    threshold: typeof th === "number" && th >= 1 && th <= 100 ? Math.round(th) : DEFAULT_THRESHOLD,
    teacherName: asStr(tn).trim() || DEFAULT_TEACHER,
    parentAccess: pa !== false,
    telegramToken: tg.trim(),
    telegramChatId: tc.trim(),
    notifyMode,
  };
}

export async function getPublicSettings(): Promise<PublicSettings> {
  const s = await getAdminSettings();
  return { sections: s.sections, threshold: s.threshold, sheetConfigured: s.sheetConfigured, parentAccess: s.parentAccess };
}

export async function updateSettings(input: Record<string, unknown>): Promise<AdminSettings> {
  await ensureDb();
  if (typeof input.sheetUrl === "string") await writeSetting("sheet_url", input.sheetUrl.trim().slice(0, 500));
  if (Array.isArray(input.sections)) {
    const list = input.sections
      .filter((s): s is string => typeof s === "string")
      .map((s) => s.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 40);
    await writeSetting("sections", Array.from(new Set(list)));
  }
  if (typeof input.threshold === "number" && Number.isFinite(input.threshold)) {
    await writeSetting("threshold", Math.min(100, Math.max(1, Math.round(input.threshold))));
  }
  if (typeof input.teacherName === "string") await writeSetting("teacher_name", input.teacherName.trim().slice(0, 80));
  if (typeof input.parentAccess === "boolean") await writeSetting("parent_access", input.parentAccess);
  if (typeof input.telegramToken === "string" || typeof input.telegramToken === "number") {
    await writeSetting("telegram_token", String(input.telegramToken).trim().slice(0, 200));
  }
  if (typeof input.telegramChatId === "string" || typeof input.telegramChatId === "number") {
    await writeSetting("telegram_chat_id", String(input.telegramChatId).trim().slice(0, 80));
  }
  if (input.notifyMode === "all" || input.notifyMode === "projects" || input.notifyMode === "off" || input.notifyMode === "milestones") {
    await writeSetting("notify_mode", input.notifyMode);
  }
  return getAdminSettings();
}

/* ================================= Units ================================= */

type UnitRow = typeof units.$inferSelect;

function rowToUnit(r: UnitRow): Unit {
  return {
    id: r.id,
    sortOrder: r.sortOrder,
    title: r.title,
    description: r.description,
    icon: r.icon,
    basicSkills: r.basicSkills ?? [],
    enrichSkills: r.enrichSkills ?? [],
  };
}

function unitToRow(u: Unit) {
  return {
    id: u.id,
    sortOrder: u.sortOrder,
    title: u.title,
    description: u.description,
    icon: u.icon,
    basicSkills: u.basicSkills,
    enrichSkills: u.enrichSkills,
    updatedAt: new Date(),
  };
}

export async function getUnits(): Promise<Unit[]> {
  await ensureDb();
  const rows = await db.select().from(units).orderBy(asc(units.sortOrder), asc(units.id));
  return rows.map(rowToUnit);
}

export async function getUnit(id: string): Promise<Unit | null> {
  await ensureDb();
  const rows = await db.select().from(units).where(eq(units.id, id)).limit(1);
  return rows[0] ? rowToUnit(rows[0]) : null;
}

export async function replaceUnits(input: unknown[]): Promise<Unit[]> {
  await ensureDb();
  const clean = sanitizeUnits(input);
  await db.transaction(async (tx) => {
    await tx.delete(units);
    if (clean.length) await tx.insert(units).values(clean.map(unitToRow));
  });
  return getUnits();
}

export async function resetUnits(): Promise<Unit[]> {
  return replaceUnits(DEFAULT_UNITS);
}

/* ------------------------------ Sanitizers ------------------------------- */

const txt = (v: unknown, max = 4000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const lines = (v: unknown, maxItems = 30, max = 600) =>
  Array.isArray(v) ? v.map((x) => txt(x, max)).filter(Boolean).slice(0, maxItems) : [];
const slug = (v: unknown, fallback: string) => txt(v, 60).replace(/[^\w-]/g, "") || fallback;
const asObj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

function sanitizeMcqs(v: unknown, prefix: string): MCQ[] {
  if (!Array.isArray(v)) return [];
  const out: MCQ[] = [];
  const seen = new Set<string>();
  v.slice(0, 20).forEach((raw, i) => {
    const o = asObj(raw);
    const text = txt(o.q, 600);
    const rawOpts = Array.isArray(o.options) ? o.options.slice(0, 6).map((x) => txt(x, 300)) : [];
    const ans = typeof o.answer === "number" ? Math.round(o.answer) : 0;
    const kept = rawOpts.map((t, idx) => ({ t, idx })).filter((x) => x.t);
    if (!text || kept.length < 2) return;
    let answer = kept.findIndex((x) => x.idx === ans);
    if (answer < 0) answer = 0;
    let id = slug(o.id, `${prefix}${i + 1}`);
    while (seen.has(id)) id = `${id}x`;
    seen.add(id);
    out.push({ id, q: text, options: kept.map((x) => x.t), answer });
  });
  return out;
}

function sanitizePairs(v: unknown): MatchPair[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((raw) => {
      const o = asObj(raw);
      return { a: txt(o.a, 200), b: txt(o.b, 200) };
    })
    .filter((p) => p.a && p.b)
    .slice(0, 12);
}

function sanitizeUnits(input: unknown[]): Unit[] {
  const unitIds = new Set<string>();
  return input.slice(0, 30).map((raw, ui) => {
    const u = asObj(raw);
    let id = slug(u.id, `u${ui + 1}`);
    while (unitIds.has(id)) id = `${id}x`;
    unitIds.add(id);
    const skillIds = new Set<string>();
    const uniqueSkillId = (v: unknown, fallback: string) => {
      let sid = slug(v, fallback);
      while (skillIds.has(sid)) sid = `${sid}x`;
      skillIds.add(sid);
      return sid;
    };

    const basicSkills: BasicSkill[] = (Array.isArray(u.basicSkills) ? u.basicSkills : []).slice(0, 20).map((rs, si) => {
      const s = asObj(rs);
      const sid = uniqueSkillId(s.id, `${id}-b${si + 1}`);
      const widget: WidgetKind = WIDGETS.includes(s.widget as WidgetKind) ? (s.widget as WidgetKind) : "none";
      return {
        id: sid,
        title: txt(s.title, 200) || `مهارة أساسية ${si + 1}`,
        outcome: txt(s.outcome, 600),
        explanation: txt(s.explanation, 8000),
        keyPoints: lines(s.keyPoints, 20),
        example: txt(s.example, 4000),
        widget,
        widgetCode: txt(s.widgetCode, 6000),
        matching: sanitizePairs(s.matching),
        activities: lines(s.activities, 15),
        diagnostic: sanitizeMcqs(s.diagnostic, `${sid}-d`),
        check: sanitizeMcqs(s.check, `${sid}-c`),
      };
    });

    const enrichSkills: EnrichSkill[] = (Array.isArray(u.enrichSkills) ? u.enrichSkills : []).slice(0, 20).map((rs, si) => {
      const s = asObj(rs);
      return {
        id: uniqueSkillId(s.id, `${id}-e${si + 1}`),
        title: txt(s.title, 200) || `مهارة إثرائية ${si + 1}`,
        outcome: txt(s.outcome, 600),
        description: txt(s.description, 2000),
        task: txt(s.task, 4000),
        deliverables: lines(s.deliverables, 10, 80),
        steps: lines(s.steps, 15),
        questions: lines(s.questions, 10),
        rubric: lines(s.rubric, 10, 160),
      };
    });

    const icon = txt(u.icon, 40);
    return {
      id,
      sortOrder: ui,
      title: txt(u.title, 200) || `الوحدة ${ui + 1}`,
      description: txt(u.description, 1000),
      icon: UNIT_ICONS[icon] ? icon : "computer",
      basicSkills,
      enrichSkills,
    };
  });
}

/* ================================= Auth ================================== */

const DEFAULT_PASSWORD = "Admin1234";
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;
let secretCache: string | null = null;

async function getSecret(): Promise<string> {
  if (secretCache) return secretCache;
  if (process.env.ADMIN_SECRET && process.env.ADMIN_SECRET.length >= 16) {
    secretCache = process.env.ADMIN_SECRET;
    return secretCache;
  }
  await ensureDb();
  const existing = await readSetting("session_secret");
  if (typeof existing === "string" && existing.length >= 32) {
    secretCache = existing;
    return existing;
  }
  const fresh = randomBytes(32).toString("hex");
  await db.insert(settings).values({ key: "session_secret", value: fresh }).onConflictDoNothing();
  const stored = await readSetting("session_secret");
  secretCache = typeof stored === "string" && stored.length >= 32 ? stored : fresh;
  return secretCache;
}

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("hex");

export async function createAdminToken(): Promise<string> {
  const payload = `admin.${Date.now() + TOKEN_TTL_MS}`;
  return `${payload}.${sign(payload, await getSecret())}`;
}

export async function verifyAdminToken(token: string): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "admin") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  if (!/^[0-9a-f]+$/i.test(parts[2])) return false;
  const expected = Buffer.from(sign(`${parts[0]}.${parts[1]}`, await getSecret()), "hex");
  const given = Buffer.from(parts[2], "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export const ADMIN_COOKIE = "athar_admin";
export const ADMIN_COOKIE_MAX_AGE = Math.floor(TOKEN_TTL_MS / 1000);

function readCookie(req: Request, name: string): string {
  const raw = req.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return rest.join("=");
      }
    }
  }
  return "";
}

/**
 * التحقق من جلسة المعلمة. يُقبل الرمز من: جسم الطلب، الترويسة المخصّصة X-Athar-Token،
 * ترويسة Authorization (توافقاً)، أو الكوكي (بشرط وجود ترويسة X-Athar-Client لمنع CSRF).
 * لا نعتمد على Authorization وحدها لأن بعض الخوادم الوسيطة تحذفها أو تستخدمها لنفسها.
 */
export async function isAdminRequest(req: Request, body?: Record<string, unknown> | null): Promise<boolean> {
  const candidates: string[] = [];
  if (body && typeof body.token === "string") candidates.push(body.token);
  candidates.push(req.headers.get("x-athar-token") ?? "");
  const auth = req.headers.get("authorization") ?? "";
  if (auth.startsWith("Bearer ")) candidates.push(auth.slice(7));
  if (req.headers.get("x-athar-client")) candidates.push(readCookie(req, ADMIN_COOKIE));
  for (const c of new Set(candidates.map((t) => t.trim()).filter(Boolean))) {
    try {
      if (await verifyAdminToken(c)) return true;
    } catch {
      /* رمز غير صالح */
    }
  }
  return false;
}

export function adminCookie(token: string | null) {
  const base = `${ADMIN_COOKIE}=${token ? encodeURIComponent(token) : ""}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned`;
  return token ? `${base}; Max-Age=${ADMIN_COOKIE_MAX_AGE}` : `${base}; Max-Age=0`;
}

function hashPassword(pw: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 64).toString("hex")}`;
}

/* تحويل ما يُكتب بلوحة المفاتيح العربية (101) إلى المقابل الإنجليزي — شائع عند نسيان تبديل اللغة */
const AR_KEYBOARD: Record<string, string> = {
  "ض": "q", "ص": "w", "ث": "e", "ق": "r", "ف": "t", "غ": "y", "ع": "u", "ه": "i", "خ": "o", "ح": "p", "ج": "[", "د": "]",
  "ش": "a", "س": "s", "ي": "d", "ب": "f", "ل": "g", "ا": "h", "ت": "j", "ن": "k", "م": "l", "ك": ";", "ط": "'",
  "ئ": "z", "ء": "x", "ؤ": "c", "ر": "v", "ى": "n", "ة": "m", "و": ",", "ز": ".", "ظ": "/", "ذ": "`",
  "\u064E": "Q", "\u064B": "W", "\u064F": "E", "\u064C": "R", "إ": "Y", "\u2018": "U", "÷": "I", "×": "O", "؛": "P",
  "\u0650": "A", "\u064D": "S", "أ": "H", "ـ": "J", "،": "K", "\u0652": "X", "آ": "N", "\u2019": "M", "؟": "?", "\u0651": "~",
};
const DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
};
const mapChars = (s: string, table: Record<string, string>) => Array.from(s).map((ch) => table[ch] ?? ch).join("");

function passwordVariants(pw: string): string[] {
  const trimmed = pw.trim();
  const digits = mapChars(trimmed, DIGITS);
  const out = [pw, trimmed, digits, mapChars(digits, AR_KEYBOARD), mapChars(digits.replace(/لا/g, "b").replace(/لأ/g, "G").replace(/لإ/g, "T").replace(/لآ/g, "B"), AR_KEYBOARD)];
  return Array.from(new Set(out)).filter((v) => v.length > 0);
}

async function verifyExact(pw: string, stored: unknown): Promise<boolean> {
  if (typeof stored !== "string" || !stored.includes(":")) {
    // كلمة المرور الافتراضية — مع تسامح في حالة الأحرف
    return pw === DEFAULT_PASSWORD || pw.toLowerCase() === DEFAULT_PASSWORD.toLowerCase();
  }
  const [salt, hash] = stored.split(":");
  const a = Buffer.from(hash, "hex");
  const b = scryptSync(pw, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function verifyPassword(pw: string): Promise<boolean> {
  if (!pw) return false;
  await ensureDb();
  const stored = await readSetting("admin_password_hash");
  for (const candidate of passwordVariants(pw).slice(0, 6)) {
    if (await verifyExact(candidate, stored)) return true;
  }
  return false;
}

export async function setPassword(pw: string) {
  await ensureDb();
  await writeSetting("admin_password_hash", hashPassword(pw));
}

/* =============================== Responses =============================== */

type ResponseRow = typeof responses.$inferSelect;

function rowToRecord(r: ResponseRow): ResponseRecord {
  return {
    id: r.id,
    ref: r.ref,
    journeyId: r.journeyId,
    studentName: r.studentName,
    section: r.section,
    unitId: r.unitId,
    unitTitle: r.unitTitle,
    path: (PATHS.includes(r.path as ResponsePath) ? r.path : "diagnostic") as ResponsePath,
    stage: (STAGES.includes(r.stage as Stage) ? r.stage : "skill") as Stage,
    status: (STATUSES.includes(r.status as ResponseStatus) ? r.status : "completed") as ResponseStatus,
    skillId: r.skillId,
    skillTitle: r.skillTitle,
    answers: Array.isArray(r.answers) ? r.answers : [],
    workType: r.workType,
    workLink: r.workLink,
    workDescription: r.workDescription,
    score: r.score,
    maxScore: r.maxScore,
    percent: r.percent,
    breakdown: Array.isArray(r.breakdown) ? r.breakdown : null,
    recommendedPath: r.recommendedPath === "remedial" || r.recommendedPath === "enrichment" ? r.recommendedPath : null,
    prePercent: r.prePercent,
    postPercent: r.postPercent,
    improvement: r.improvement,
    teacherScore: r.teacherScore,
    teacherNote: r.teacherNote,
    sheetStatus: r.sheetStatus as SheetStatus,
    createdAt: r.createdAt.toISOString(),
  };
}

const str = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
};
const int = (v: unknown, min = -1000, max = 100000): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : null;

export function parseResponseInput(
  b: Record<string, unknown>,
): { ok: true; value: ResponseInput } | { ok: false; error: string } {
  const ref = str(b.ref, 80);
  const journeyId = str(b.journeyId, 80);
  const studentName = str(b.studentName, 80);
  const section = str(b.section, 60);
  const unitId = str(b.unitId, 60);
  const unitTitle = str(b.unitTitle, 200);
  if (!ref || !journeyId || !studentName || !section || !unitId || !unitTitle) {
    return { ok: false, error: "بيانات الإرسال ناقصة" };
  }
  if (!PATHS.includes(b.path as ResponsePath)) return { ok: false, error: "نوع المسار غير صحيح" };
  if (!STAGES.includes(b.stage as Stage)) return { ok: false, error: "المرحلة غير صحيحة" };
  if (!STATUSES.includes(b.status as ResponseStatus)) return { ok: false, error: "الحالة غير صحيحة" };

  const answers: AnswerItem[] = Array.isArray(b.answers)
    ? b.answers.slice(0, 60).map((raw) => {
        const a = asObj(raw);
        const item: AnswerItem = { q: str(a.q, 600) ?? "", a: str(a.a, 5000) ?? "—" };
        if (typeof a.correct === "boolean") item.correct = a.correct;
        const expected = str(a.expected, 600);
        if (expected) item.expected = expected;
        return item;
      })
    : [];
  const breakdown: SkillBreakdown[] | null = Array.isArray(b.breakdown)
    ? b.breakdown.slice(0, 40).map((raw) => {
        const x = asObj(raw);
        return {
          skillId: str(x.skillId, 80) ?? "",
          title: str(x.title, 200) ?? "",
          correct: int(x.correct, 0, 1000) ?? 0,
          total: int(x.total, 0, 1000) ?? 0,
        };
      })
    : null;
  const rec = b.recommendedPath;
  const workLink = str(b.workLink, 600);

  return {
    ok: true,
    value: {
      ref,
      journeyId,
      studentName,
      section,
      unitId,
      unitTitle,
      path: b.path as ResponsePath,
      stage: b.stage as Stage,
      status: b.status as ResponseStatus,
      skillId: str(b.skillId, 80),
      skillTitle: str(b.skillTitle, 200),
      answers,
      workType: str(b.workType, 80),
      workLink: workLink && /^https?:\/\//i.test(workLink) ? workLink : workLink ? `https://${workLink}` : null,
      workDescription: str(b.workDescription, 6000),
      score: int(b.score, 0, 10000),
      maxScore: int(b.maxScore, 0, 10000),
      percent: int(b.percent, 0, 100),
      breakdown,
      recommendedPath: rec === "remedial" || rec === "enrichment" ? (rec as PathKind) : null,
      prePercent: int(b.prePercent, 0, 100),
      postPercent: int(b.postPercent, 0, 100),
      improvement: int(b.improvement, -100, 100),
    },
  };
}

export async function saveResponse(input: ResponseInput): Promise<{ record: ResponseRecord; created: boolean }> {
  await ensureDb();
  const inserted = await db
    .insert(responses)
    .values({
      ref: input.ref,
      journeyId: input.journeyId,
      studentName: input.studentName,
      section: input.section,
      unitId: input.unitId,
      unitTitle: input.unitTitle,
      path: input.path,
      stage: input.stage,
      status: input.status,
      skillId: input.skillId ?? null,
      skillTitle: input.skillTitle ?? null,
      answers: input.answers ?? [],
      workType: input.workType ?? null,
      workLink: input.workLink ?? null,
      workDescription: input.workDescription ?? null,
      score: input.score ?? null,
      maxScore: input.maxScore ?? null,
      percent: input.percent ?? null,
      breakdown: input.breakdown ?? null,
      recommendedPath: input.recommendedPath ?? null,
      prePercent: input.prePercent ?? null,
      postPercent: input.postPercent ?? null,
      improvement: input.improvement ?? null,
      sheetStatus: "pending",
    })
    .onConflictDoNothing({ target: responses.ref })
    .returning();
  if (inserted[0]) return { record: rowToRecord(inserted[0]), created: true };
  const existing = await db.select().from(responses).where(eq(responses.ref, input.ref)).limit(1);
  return { record: rowToRecord(existing[0]), created: false };
}

export async function listResponses(): Promise<ResponseRecord[]> {
  await ensureDb();
  const rows = await db.select().from(responses).orderBy(desc(responses.createdAt)).limit(10000);
  return rows.map(rowToRecord);
}

export async function reviewResponse(id: number, teacherScore: number | null, teacherNote: string | null) {
  await ensureDb();
  const rows = await db.select().from(responses).where(eq(responses.id, id)).limit(1);
  const row = rows[0];
  if (!row) return null;
  const status = row.stage === "project" ? (teacherScore !== null ? "reviewed" : "submitted") : row.status;
  const updated = await db
    .update(responses)
    .set({ teacherScore, teacherNote, status })
    .where(eq(responses.id, id))
    .returning();
  return updated[0] ? rowToRecord(updated[0]) : null;
}

export async function deleteResponse(id: number) {
  await ensureDb();
  await db.delete(responses).where(eq(responses.id, id));
}

export async function deleteAllResponses() {
  await ensureDb();
  await db.delete(responses);
}

export async function markSheet(ids: number[], status: SheetStatus) {
  if (!ids.length) return;
  await ensureDb();
  await db.update(responses).set({ sheetStatus: status }).where(inArray(responses.id, ids));
}

export async function markSheetByRefs(refs: string[], status: SheetStatus) {
  if (!refs.length) return;
  await ensureDb();
  await db.update(responses).set({ sheetStatus: status }).where(inArray(responses.ref, refs));
}

/* ============================ Google Sheets ============================== */

export const SHEET_HEADERS = [
  "التاريخ والوقت",
  "اسم الطالبة",
  "الشعبة",
  "الوحدة",
  "نوع المسار",
  "المرحلة",
  "المهارة",
  "نوع العمل",
  "رابط العمل",
  "وصف العمل",
  "الإجابات",
  "الدرجة",
  "النسبة %",
  "حالة الإنجاز",
  "الاختبار القبلي %",
  "الاختبار البعدي %",
  "مقدار التحسن",
  "المسار الموصى به",
  "رقم المرجع",
];

export function toSheetRow(r: ResponseRecord): (string | number)[] {
  return [
    formatDateTime(r.createdAt),
    safeCell(r.studentName),
    safeCell(r.section),
    r.unitTitle,
    PATH_LABELS[r.path],
    STAGE_LABELS[r.stage],
    r.skillTitle ? safeCell(r.skillTitle) : "—",
    r.workType ? safeCell(r.workType) : "",
    r.workLink ? safeCell(r.workLink) : "",
    r.workDescription ? safeCell(r.workDescription) : "",
    safeCell(answersToText(r.answers)),
    r.score !== null && r.maxScore !== null ? `${r.score} من ${r.maxScore}` : "",
    r.percent ?? "",
    STATUS_LABELS[r.status],
    r.prePercent ?? "",
    r.postPercent ?? "",
    r.improvement ?? "",
    r.recommendedPath ? PATH_LABELS[r.recommendedPath] : "",
    r.ref,
  ];
}

const sheetBody = (rows: ResponseRecord[]) =>
  JSON.stringify({ sheetName: SHEET_TAB_NAME, headers: SHEET_HEADERS, refColumn: SHEET_HEADERS.length, rows: rows.map(toSheetRow) });

export const testSheetBody = () =>
  JSON.stringify({
    sheetName: TEST_TAB_NAME,
    headers: ["التاريخ والوقت", "النتيجة", "المصدر"],
    rows: [[formatDateTime(new Date()), "تم اختبار الاتصال بنجاح ✓", "لوحة المعلمة — منصة أثر"]],
  });

export async function postToSheet(url: string, body: string): Promise<{ ok: boolean; reachable: boolean; message: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body,
      redirect: "follow",
      signal: controller.signal,
      cache: "no-store",
    });
    const text = await res.text();
    let data: { ok?: boolean; error?: string } | null = null;
    try {
      data = JSON.parse(text) as { ok?: boolean; error?: string };
    } catch {
      data = null;
    }
    if (data?.ok) return { ok: true, reachable: true, message: "تم الإرسال إلى Google Sheets بنجاح" };
    if (data && data.ok === false) return { ok: false, reachable: true, message: `خطأ من Apps Script: ${data.error ?? "غير معروف"}` };
    if (res.status === 404) {
      return {
        ok: false,
        reachable: true,
        message: "الرابط غير صحيح أو لم يُنشر بعد (HTTP 404) — تأكدي من نسخ «رابط تطبيق الويب» المنتهي بـ /exec بعد النشر",
      };
    }
    if (res.status === 401 || res.status === 403) {
      return { ok: false, reachable: true, message: "الوصول مرفوض — اجعلي صلاحية «من يمكنه الوصول» على «أي شخص (Anyone)» ثم أعيدي النشر" };
    }
    if (!res.ok) return { ok: false, reachable: true, message: `استجابة غير متوقعة من الرابط (HTTP ${res.status})` };
    return {
      ok: false,
      reachable: true,
      message: "الرابط لا يعيد استجابة صحيحة — تأكدي من لصق كود Apps Script ونشره كتطبيق ويب بصلاحية «أي شخص»",
    };
  } catch {
    return { ok: false, reachable: false, message: "تعذّر الوصول إلى رابط Google Apps Script من الخادم" };
  } finally {
    clearTimeout(timer);
  }
}

export type SheetResult = { status: SheetStatus; message: string; url?: string; body?: string };

export async function forwardRecords(records: ResponseRecord[]): Promise<SheetResult> {
  if (!records.length) return { status: "sent", message: "لا توجد بيانات للإرسال" };
  const { sheetUrl } = await getAdminSettings();
  const ids = records.map((r) => r.id);
  if (!sheetUrl) {
    await markSheet(ids, "not_configured");
    return { status: "not_configured", message: "لم يتم ربط Google Sheets بعد" };
  }
  const body = sheetBody(records);
  const res = await postToSheet(sheetUrl, body);
  const status: SheetStatus = res.ok ? "sent" : res.reachable ? "failed" : "unreachable";
  await markSheet(ids, status);
  return status === "unreachable" ? { status, message: res.message, url: sheetUrl, body } : { status, message: res.message };
}

export async function syncPending(): Promise<SheetResult & { count: number; ids: number[] }> {
  await ensureDb();
  const rows = await db
    .select()
    .from(responses)
    .where(notInArray(responses.sheetStatus, ["sent", "sent_browser"]))
    .orderBy(asc(responses.createdAt))
    .limit(500);
  const records = rows.map(rowToRecord);
  if (!records.length) return { status: "sent", message: "جميع الاستجابات متزامنة مسبقاً ✓", count: 0, ids: [] };
  const result = await forwardRecords(records);
  return { ...result, count: records.length, ids: records.map((r) => r.id) };
}

/* ========================= ربط أولياء الأمور (أكواد) ========================= */

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomGuardianCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => CODE_ALPHABET[n % CODE_ALPHABET.length]).join("");
}

type GuardianRow = typeof guardians.$inferSelect;

function guardianToRecord(r: GuardianRow): GuardianRecord {
  return {
    id: r.id,
    code: r.code,
    studentName: r.studentName,
    section: r.section,
    status: r.status === "revoked" ? "revoked" : "active",
    source: r.source === "teacher" ? "teacher" : "auto",
    note: r.note,
    createdAt: r.createdAt.toISOString(),
  };
}

/** يُنشئ كود متابعة للطالبة إن لم يكن موجوداً، ويعيده في كل مرة (يُستدعى عند أول إرسال للطالبة) */
export async function ensureGuardianCode(studentName: string, section: string): Promise<string> {
  await ensureDb();
  const name = normalizeName(studentName);
  const key = studentKey(name, section);
  const found = await db.select().from(guardians).where(eq(guardians.key, key)).limit(1);
  if (found[0]) return found[0].code;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const inserted = await db
        .insert(guardians)
        .values({ key, code: randomGuardianCode(), studentName: name, section, status: "active", source: "auto" })
        .onConflictDoNothing()
        .returning();
      if (inserted[0]) return inserted[0].code;
      const again = await db.select().from(guardians).where(eq(guardians.key, key)).limit(1);
      if (again[0]) return again[0].code;
    } catch {
      /* تعارض في الكود → جيل جديد */
    }
  }
  return "";
}

export async function listGuardians(): Promise<GuardianRecord[]> {
  await ensureDb();
  const rows = await db.select().from(guardians).orderBy(desc(guardians.createdAt));
  return rows.map(guardianToRecord);
}

export async function findGuardianByCode(code: string): Promise<GuardianRecord | null> {
  await ensureDb();
  const rows = await db.select().from(guardians).where(eq(guardians.code, code)).limit(1);
  return rows[0] ? guardianToRecord(rows[0]) : null;
}

export async function createGuardian(studentName: string, section: string, note?: string | null): Promise<GuardianRecord | null> {
  await ensureGuardianCode(studentName, section);
  const key = studentKey(normalizeName(studentName), section);
  const updated = await db
    .update(guardians)
    .set({ note: note?.trim().slice(0, 400) || null, source: "teacher", updatedAt: new Date() })
    .where(eq(guardians.key, key))
    .returning();
  return updated[0] ? guardianToRecord(updated[0]) : null;
}

export async function setGuardianStatus(id: number, status: GuardianStatus): Promise<GuardianRecord | null> {
  await ensureDb();
  const rows = await db.update(guardians).set({ status, updatedAt: new Date() }).where(eq(guardians.id, id)).returning();
  return rows[0] ? guardianToRecord(rows[0]) : null;
}

export async function rotateGuardianCode(id: number): Promise<GuardianRecord | null> {
  await ensureDb();
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const rows = await db
        .update(guardians)
        .set({ code: randomGuardianCode(), updatedAt: new Date() })
        .where(eq(guardians.id, id))
        .returning();
      if (rows[0]) return guardianToRecord(rows[0]);
    } catch {
      /* كود مكرر — جرّبي غيره */
    }
  }
  return null;
}

export async function deleteGuardian(id: number): Promise<void> {
  await ensureDb();
  await db.delete(guardians).where(eq(guardians.id, id));
}

/* ============================== إشعارات فورية ==============================
 * اختيارياً: إشعار Telegram يصل المعلمة عند كل استجابة جديدة.
 * يعمل من الخادم مباشرة، وبدونه تصل الاستجابات إلى اللوحة و Google Sheets. */

const notifyThrottle = new Map<string, number>();

export async function sendTelegramMessage(token: string, chatId: string, text: string): Promise<{ ok: boolean; message: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
    if (data?.ok) return { ok: true, message: "أُرسل الإشعار إلى تيليجرام ✓" };
    if (res.status === 401) return { ok: false, message: "توكن البوت غير صحيح" };
    if (res.status === 400) return { ok: false, message: `معرّف الدردشة غير صحيح أو لم تبدأِ البوت (${data?.description ?? "400"})` };
    return { ok: false, message: data?.description ?? `فشل الإرسال (HTTP ${res.status})` };
  } catch {
    return { ok: false, message: "تعذّر الوصول إلى تيليجرام من الخادم — تحققي من الشبكة" };
  } finally {
    clearTimeout(timer);
  }
}

function buildNotifyText(input: ResponseInput): string {
  const lines = [
    "🔔 أثر | استجابة جديدة",
    `👧 الطالبة: ${input.studentName}`,
    `🏫 الشعبة: ${input.section}`,
    `📚 الوحدة: ${input.unitTitle}`,
    `🧭 المرحلة: ${STAGE_LABELS[input.stage]}${input.path !== "diagnostic" ? ` — المسار ${PATH_LABELS[input.path]}` : ""}`,
  ];
  if (input.skillTitle) lines.push(`🎯 المهارة: ${input.skillTitle}`);
  if (input.percent !== null && input.percent !== undefined) {
    lines.push(`📊 النتيجة: ${input.percent}%${input.score !== null && input.maxScore !== null ? ` (${input.score} من ${input.maxScore})` : ""}`);
  }
  if (input.improvement !== null && input.improvement !== undefined) lines.push(`📈 التحسن: ${signed(input.improvement)}`);
  if (input.workType) lines.push(`📎 العمل: ${input.workType}`);
  if (input.workLink) lines.push(`🔗 ${input.workLink}`);
  lines.push(`⏱️ ${formatDateTime(new Date())}`);
  return lines.join("\n");
}

/** يُستدعى بعد حفظ استجابة جديدة (رسالة جانبية لا تعطّل إرسال الطالبة) */
export async function notifyNewResponse(input: ResponseInput): Promise<void> {
  try {
    const s = await getAdminSettings();
    if (s.notifyMode === "off" || !s.telegramToken || !s.telegramChatId) return;
    const allowed =
      s.notifyMode === "all" ||
      (s.notifyMode === "projects" && input.stage === "project") ||
      (s.notifyMode === "milestones" && (input.stage === "post" || input.stage === "project"));
    if (!allowed) return;
    const key = `${input.journeyId}:${input.stage}:${input.skillId ?? ""}`;
    const now = Date.now();
    if (s.notifyMode === "all") {
      const last = notifyThrottle.get(key);
      if (last && now - last < 120_000) return;
    }
    notifyThrottle.set(key, now);
    if (notifyThrottle.size > 400) notifyThrottle.clear();
    const res = await sendTelegramMessage(s.telegramToken, s.telegramChatId, buildNotifyText(input));
    if (!res.ok) console.warn("[notify] telegram:", res.message);
  } catch (err) {
    console.warn("[notify] failed", err);
  }
}

export async function sendTestNotification(): Promise<{ ok: boolean; message: string }> {
  const s = await getAdminSettings();
  if (!s.telegramToken || !s.telegramChatId) return { ok: false, message: "يرجى إدخال توكن البوت ومعرّف الدردشة أولاً" };
  return sendTelegramMessage(
    s.telegramToken,
    s.telegramChatId,
    `✅ رسالة تجريبية من منصة «أثر»\nستصلكِ هنا استجابات الطالبات حسب وضع الإشعارات المحدّد.\n${formatDateTime(new Date())}`,
  );
}

/* ============================ تقرير متابعة ولي الأمر ============================ */

export async function buildParentReport(studentName: string, section: string, threshold: number): Promise<ParentReport | null> {
  const all = await listResponses();
  const target = normalizeName(studentName);
  const rows = all.filter((r) => normalizeName(r.studentName) === target && r.section === section);
  if (!rows.length) return null;
  const [unitList, journeys] = [await getUnits(), buildJourneys(rows)];

  const units: ParentUnitReport[] = journeys.map((j) => {
    const unit = unitList.find((u) => u.id === j.unitId);
    const jRows = rows.filter((r) => r.journeyId === j.journeyId);
    const focus = new Set<string>();
    for (const r of jRows) {
      if (r.stage === "pre" && r.breakdown) {
        for (const b of r.breakdown) if (b.total > 0 && pct(b.correct, b.total) < threshold) focus.add(b.title);
      }
      if (r.status === "needs_support" && r.skillTitle) focus.add(r.skillTitle);
    }
    const projRows = jRows.filter((r) => r.stage === "project");
    const reviewed = projRows.filter((r) => r.teacherScore !== null);
    return {
      unitTitle: unit?.title ?? j.unitTitle,
      path: j.path,
      pre: j.pre,
      post: j.post,
      improvement: j.improvement,
      skillsDone: j.skillsDone,
      skillsNeedSupport: j.skillsNeedSupport,
      projects: projRows.length,
      reviewedProjects: reviewed.length,
      projectScore: reviewed.length ? Math.round(reviewed.reduce((a, r) => a + (r.teacherScore ?? 0), 0) / reviewed.length) : null,
      lastActivity: j.lastAt,
      focus: [...focus].slice(0, 4),
    };
  });

  const measured = journeys.filter((j) => j.pre !== null && j.post !== null);
  const avgPre = measured.length ? Math.round(measured.reduce((a, j) => a + (j.pre ?? 0), 0) / measured.length) : null;
  const avgPost = measured.length ? Math.round(measured.reduce((a, j) => a + (j.post ?? 0), 0) / measured.length) : null;
  const improvement = avgPre !== null && avgPost !== null ? avgPost - avgPre : null;
  const completedUnits = journeys.filter((j) => j.post !== null).length;

  const strengths = new Set<string>();
  const needs = new Set<string>();
  for (const r of rows) {
    if (!r.breakdown) continue;
    for (const b of r.breakdown) {
      if (b.total <= 0) continue;
      const p = pct(b.correct, b.total);
      if (r.stage === "post" && p >= threshold) strengths.add(b.title);
      if (r.stage === "pre" && p < threshold) needs.add(b.title);
    }
  }
  const projects = rows
    .filter((r) => r.stage === "project")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => ({
      unitTitle: r.unitTitle,
      skillTitle: r.skillTitle,
      workType: r.workType,
      workLink: r.workLink,
      status: r.status,
      teacherScore: r.teacherScore,
      teacherNote: r.teacherNote,
      at: r.createdAt,
    }));

  const best = avgPost ?? avgPre ?? 0;
  const level: ParentLevel = best >= 85 ? "excellent" : best >= 70 ? "good" : best >= 50 ? "developing" : "need-support";
  const activities = [...rows]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 14)
    .map((r) => ({
      text: `${STAGE_LABELS[r.stage]}${r.skillTitle ? ` — ${r.skillTitle}` : ` — ${r.unitTitle}`}${r.percent !== null ? ` (${r.percent}%)` : ""}`,
      at: r.createdAt,
      kind: (r.stage === "post" || r.stage === "pre" ? "test" : r.stage === "project" ? "project" : r.stage === "path" ? "path" : "skill") as
        | "test"
        | "project"
        | "path"
        | "skill",
    }));

  return {
    studentName: target,
    section,
    generatedAt: new Date().toISOString(),
    units,
    projects,
    activities,
    overall: {
      startedUnits: journeys.length,
      completedUnits,
      avgPre,
      avgPost,
      improvement,
      relativeGain: avgPre !== null && avgPost !== null ? relativeGain(avgPre, avgPost) : null,
      projects: projects.length,
      completionRate: pct(completedUnits, Math.max(1, journeys.length)),
      strengths: [...strengths].slice(0, 6),
      needs: [...needs].slice(0, 6),
      level,
      levelLabel: LEVEL_COPY[level].label,
      levelNote: LEVEL_COPY[level].note,
    },
  };
}
