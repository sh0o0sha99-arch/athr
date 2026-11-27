/* ------------------------------------------------------------------
 * أثر — ثوابت وأنواع وأدوات مشتركة (تعمل في الخادم والمتصفح)
 * ------------------------------------------------------------------ */

export const SCHOOL_NAME = "الثانوية الثامنة عشرة";
export const PLATFORM_NAME = "أثر";
export const SUBJECT_NAME = "التقنية الرقمية";
export const GRADE_NAME = "الصف الأول الثانوي";
export const DEVELOPER_CREDIT = "تنفيذ وتطوير أ/عائشه الثبيتي";
export const DEFAULT_TEACHER = "أ.عائشه الثبيتي";
export const DEFAULT_SECTIONS = [
  "أول ثانوي / 1",
  "أول ثانوي / 2",
  "أول ثانوي / 3",
  "أول ثانوي / 4",
  "أول ثانوي / 5",
];
export const DEFAULT_THRESHOLD = 70;
export const SHEET_TAB_NAME = "استجابات الطالبات";
export const TEST_TAB_NAME = "اختبار الاتصال";

/* ------------------------------ Types ------------------------------ */

export type MCQ = { id: string; q: string; options: string[]; answer: number };
export type MatchPair = { a: string; b: string };
export type WidgetKind = "none" | "binary" | "logic" | "html";

export type BasicSkill = {
  id: string;
  title: string;
  outcome: string;
  explanation: string;
  keyPoints: string[];
  example: string;
  widget: WidgetKind;
  widgetCode: string;
  matching: MatchPair[];
  activities: string[];
  diagnostic: MCQ[];
  check: MCQ[];
};

export type EnrichSkill = {
  id: string;
  title: string;
  outcome: string;
  description: string;
  task: string;
  deliverables: string[];
  steps: string[];
  questions: string[];
  rubric: string[];
};

export type Unit = {
  id: string;
  sortOrder: number;
  title: string;
  description: string;
  icon: string;
  basicSkills: BasicSkill[];
  enrichSkills: EnrichSkill[];
};

export type PathKind = "remedial" | "enrichment";
export type ResponsePath = PathKind | "diagnostic";
export type Stage = "pre" | "path" | "skill" | "project" | "post";
export type ResponseStatus = "started" | "completed" | "needs_support" | "submitted" | "reviewed";
export type SheetStatus = "pending" | "sent" | "sent_browser" | "failed" | "unreachable" | "not_configured";
export type AnswerItem = { q: string; a: string; correct?: boolean; expected?: string };
export type SkillBreakdown = { skillId: string; title: string; correct: number; total: number };

export type ResponseInput = {
  ref: string;
  journeyId: string;
  studentName: string;
  section: string;
  unitId: string;
  unitTitle: string;
  path: ResponsePath;
  stage: Stage;
  status: ResponseStatus;
  skillId?: string | null;
  skillTitle?: string | null;
  answers?: AnswerItem[];
  workType?: string | null;
  workLink?: string | null;
  workDescription?: string | null;
  score?: number | null;
  maxScore?: number | null;
  percent?: number | null;
  breakdown?: SkillBreakdown[] | null;
  recommendedPath?: PathKind | null;
  prePercent?: number | null;
  postPercent?: number | null;
  improvement?: number | null;
};

export type ResponseRecord = {
  id: number;
  ref: string;
  journeyId: string;
  studentName: string;
  section: string;
  unitId: string;
  unitTitle: string;
  path: ResponsePath;
  stage: Stage;
  status: ResponseStatus;
  skillId: string | null;
  skillTitle: string | null;
  answers: AnswerItem[];
  workType: string | null;
  workLink: string | null;
  workDescription: string | null;
  score: number | null;
  maxScore: number | null;
  percent: number | null;
  breakdown: SkillBreakdown[] | null;
  recommendedPath: PathKind | null;
  prePercent: number | null;
  postPercent: number | null;
  improvement: number | null;
  teacherScore: number | null;
  teacherNote: string | null;
  sheetStatus: SheetStatus;
  createdAt: string;
};

export type PublicSettings = { sections: string[]; threshold: number; sheetConfigured: boolean; parentAccess: boolean };
export type AdminSettings = PublicSettings & {
  sheetUrl: string;
  teacherName: string;
  telegramToken: string;
  telegramChatId: string;
  notifyMode: NotifyMode;
};

/* ------------------------- ربط أولياء الأمور والإشعارات ------------------------- */

export type NotifyMode = "off" | "milestones" | "projects" | "all";
export const NOTIFY_MODES: { value: NotifyMode; label: string; hint: string }[] = [
  { value: "off", label: "بدون إشعارات", hint: "الاستجابات تصل إلى اللوحة و Google Sheets فقط" },
  { value: "milestones", label: "الإنجازات المهمة", hint: "عند إكمال الاختبار البعدي أو تسليم عمل إثرائي" },
  { value: "projects", label: "الأعمال الإثرائية فقط", hint: "عند تسليم مشروع/عمل تطبيقي" },
  { value: "all", label: "كل استجابة", hint: "تنبيه فوري لكل إرسال (قد يكون كثيراً)" },
];

export type GuardianStatus = "active" | "revoked";
export type GuardianSource = "auto" | "teacher";
export type GuardianRecord = {
  id: number;
  code: string;
  studentName: string;
  section: string;
  status: GuardianStatus;
  source: GuardianSource;
  note: string | null;
  createdAt: string;
};

export type ParentLevel = "excellent" | "good" | "developing" | "need-support";
export type ParentUnitReport = {
  unitTitle: string;
  path: PathKind | null;
  pre: number | null;
  post: number | null;
  improvement: number | null;
  skillsDone: number;
  skillsNeedSupport: number;
  projects: number;
  reviewedProjects: number;
  projectScore: number | null;
  lastActivity: string;
  focus: string[];
};
export type ParentProject = {
  unitTitle: string;
  skillTitle: string | null;
  workType: string | null;
  workLink: string | null;
  status: ResponseStatus;
  teacherScore: number | null;
  teacherNote: string | null;
  at: string;
};
export type ParentActivity = { text: string; at: string; kind: "test" | "skill" | "project" | "path" };
export type ParentReport = {
  studentName: string;
  section: string;
  generatedAt: string;
  units: ParentUnitReport[];
  projects: ParentProject[];
  activities: ParentActivity[];
  overall: {
    startedUnits: number;
    completedUnits: number;
    avgPre: number | null;
    avgPost: number | null;
    improvement: number | null;
    relativeGain: number | null;
    projects: number;
    completionRate: number;
    strengths: string[];
    needs: string[];
    level: ParentLevel;
    levelLabel: string;
    levelNote: string;
  };
};

export const LEVEL_COPY: Record<ParentLevel, { label: string; note: string }> = {
  excellent: {
    label: "ممتاز",
    note: "ما شاء الله، ابنتكِ أظهرت تميزاً ومثابرة تستحقان الفخر. شكراً لكِ على دعمها وتشجيعها؛ هذا الأثر الجميل ثمرة جهدكما معاً. مبارك لكما هذا الإنجاز، واصلا التألق!",
  },
  good: {
    label: "جيد",
    note: "أحسنت ابنتكِ، فقد حققت مستوى جيداً بفضل اجتهادها. شكراً لكِ على وقوفكِ بجانبها؛ استمرار التشجيع والمراجعة القصيرة يساعدانها على بلوغ مستوى أعلى بإذن الله.",
  },
  developing: {
    label: "قيد التطور",
    note: "ابنتكِ تتقدم خطوةً خطوة، وكل محاولة تمنحها خبرة جديدة. تشجيعكِ واحتفاؤكِ بجهدها أهم من الدرجة، ومع أنشطة قصيرة منتظمة ستتحسن بإذن الله.",
  },
  "need-support": {
    label: "تحتاج دعماً",
    note: "لا تقلقي، هذه نتيجة مرحلية وليست حكماً على قدرات ابنتكِ. كل محاولة بداية جديدة، وتشجيعكِ لها يمنحها الثقة. ابدآ بخطوة بسيطة يومياً، ونحن نساندها.",
  },
};

/* ------------------------------ Labels ----------------------------- */

export const PATHS: ResponsePath[] = ["remedial", "enrichment", "diagnostic"];
export const STAGES: Stage[] = ["pre", "path", "skill", "project", "post"];
export const STATUSES: ResponseStatus[] = ["started", "completed", "needs_support", "submitted", "reviewed"];
export const WIDGETS: WidgetKind[] = ["none", "binary", "logic", "html"];

export const PATH_LABELS: Record<ResponsePath, string> = {
  remedial: "علاجي",
  enrichment: "إثرائي",
  diagnostic: "تشخيصي",
};
export const STAGE_LABELS: Record<Stage, string> = {
  pre: "اختبار قبلي",
  path: "اختيار المسار",
  skill: "نشاط علاجي",
  project: "عمل إثرائي",
  post: "اختبار بعدي",
};
export const STATUS_LABELS: Record<ResponseStatus, string> = {
  started: "بدأت المسار",
  completed: "مكتمل",
  needs_support: "يحتاج متابعة",
  submitted: "بانتظار التقييم",
  reviewed: "تم التقييم",
};
export const SHEET_LABELS: Record<SheetStatus, string> = {
  pending: "قيد الانتظار",
  sent: "أُرسل",
  sent_browser: "أُرسل من المتصفح",
  failed: "فشل الإرسال",
  unreachable: "تعذّر الوصول",
  not_configured: "غير مربوط",
};
export const WIDGET_LABELS: Record<WidgetKind, string> = {
  none: "بدون نشاط تفاعلي",
  binary: "لوحة البتات (الأنظمة العددية)",
  logic: "محاكي البوابات المنطقية",
  html: "محرر HTML المباشر",
};

export const UNIT_ICONS: Record<string, { src: string; label: string }> = {
  computer: { src: "/images/unit-computer.jpg", label: "الحاسب والبيانات" },
  cloud: { src: "/images/unit-cloud.jpg", label: "العمل عبر الإنترنت" },
  ai: { src: "/images/unit-ai.jpg", label: "الذكاء الاصطناعي والتحكم" },
  html: { src: "/images/unit-html.jpg", label: "البرمجة والويب" },
  impact: { src: "/images/impact.jpg", label: "البيانات والتحليل" },
  enrich: { src: "/images/path-enrich.jpg", label: "الإبداع والابتكار" },
  remedial: { src: "/images/path-remedial.jpg", label: "المهارات الأساسية" },
  teacher: { src: "/images/teacher.jpg", label: "لوحات المعلومات" },
};
export const unitIcon = (key: string) => UNIT_ICONS[key] ?? UNIT_ICONS.computer;

const ORDINALS = ["الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة"];
export const unitOrdinal = (i: number) => `الوحدة ${ORDINALS[i] ?? String(i + 1)}`;

export const RUBRIC_LEVELS = ["مبتدئ", "نامٍ", "متمكن", "متميز"];
export const FALLBACK_DELIVERABLES = ["رابط مشروع", "عرض تقديمي", "إنفوجرافيك", "كود برمجي", "نموذج أو تصميم", "فيديو", "مستند"];

/* ------------------------------ Helpers ---------------------------- */

export function uid(prefix = ""): string {
  let rand = "";
  try {
    const arr = new Uint32Array(2);
    crypto.getRandomValues(arr);
    rand = Array.from(arr, (n) => n.toString(36)).join("");
  } catch {
    rand = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  }
  return `${prefix}${Date.now().toString(36)}${rand}`;
}

export const pct = (correct: number, total: number) => (total > 0 ? Math.round((correct / total) * 100) : 0);

export function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export const normalizeName = (s: string) => s.replace(/\s+/g, " ").trim();
export const studentKey = (name: string, section: string) => `${normalizeName(name)}|${section}`;
export const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export function relativeGain(pre: number, post: number) {
  if (pre <= 0) return post > 0 ? 100 : 0;
  return Math.round(((post - pre) / pre) * 100);
}

export const GUARDIAN_CODE_LENGTH = 6;

const AR_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
};
export const toLatinDigits = (s: string) => Array.from(s ?? "").map((c) => AR_DIGITS[c] ?? c).join("");

/** توحيد شكل كود المتابعة: أحرف لاتينية كبيرة وأرقام فقط (يسمح بلصقه بصيغة «ATH-XXXXXX») */
export function normalizeCode(input: string): string {
  let s = toLatinDigits((input || "").toUpperCase()).replace(/[^A-Z0-9]/g, "");
  if (s.length === 9 && s.startsWith("ATH")) s = s.slice(3);
  return s.slice(0, 12);
}

export function formatDateTime(value: string | Date) {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Riyadh",
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 16).replace("T", " ");
  }
}

export function formatLongDate(d: Date, calendar: "gregory" | "islamic-umalqura") {
  try {
    return new Intl.DateTimeFormat(`ar-SA-u-ca-${calendar}-nu-latn`, {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "Asia/Riyadh",
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function answersToText(answers: AnswerItem[]) {
  return answers
    .map((a, i) => {
      const mark = a.correct === undefined ? "" : a.correct ? " ✓" : ` ✗ (الصحيح: ${a.expected ?? "—"})`;
      return `${i + 1}) ${a.q} ← ${a.a}${mark}`;
    })
    .join(" | ");
}

/** يمنع تفسير النصوص كمعادلات في Google Sheets / Excel */
export function safeCell(v: string) {
  return /^[=+\-@]/.test(v) ? `'${v}` : v;
}

export type Feedback = { title: string; message: string; tone: "great" | "good" | "ok" | "same" | "down" };

export function feedbackFor(pre: number | null, post: number): Feedback {
  if (pre === null) return { title: "أحسنتِ! 🌟", message: `حققتِ ${post}% في الاختبار البعدي، استمري في صناعة أثركِ.`, tone: "good" };
  const d = post - pre;
  if (post >= 90 && d >= 0) return { title: "إتقان متميز! 🏆", message: "وصلتِ إلى مستوى الإتقان، أثركِ الرقمي يلمع ويُلهم زميلاتكِ!", tone: "great" };
  if (d >= 30) return { title: "قفزة رائعة! 🚀", message: "تحسّن مذهل يعكس جهدكِ والتزامكِ بالخطة، فخورون بكِ!", tone: "great" };
  if (d >= 10) return { title: "تحسّن ملحوظ 🌟", message: "خطواتكِ تصنع فرقاً حقيقياً، واصلي التقدم بثقة.", tone: "good" };
  if (d > 0) return { title: "خطوة للأمام 💪", message: "كل تقدم مهما كان صغيراً يصنع أثراً، أنتِ على الطريق الصحيح.", tone: "ok" };
  if (d === 0) return { title: "ثباتٌ في المستوى", message: "حافظتِ على مستواكِ، جرّبي أنشطة إضافية لتصنعي قفزة جديدة.", tone: "same" };
  return { title: "المحاولة بداية النجاح ✨", message: "راجعي المهارات التي تحتاج دعماً وأعيدي المحاولة، أنتِ قادرة!", tone: "down" };
}

/* --------------------- Google Apps Script (للنسخ) ------------------- */

export const APPS_SCRIPT_CODE = `/**
 * منصة «أثر» — استقبال استجابات الطالبات في Google Sheets
 * الثانوية الثامنة عشرة — التقنية الرقمية (الصف الأول الثانوي)
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var name = data.sheetName || 'استجابات الطالبات';
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sheet.getLastRow() === 0 && data.headers) {
      sheet.appendRow(data.headers);
      sheet.getRange(1, 1, 1, data.headers.length)
        .setFontWeight('bold').setBackground('#8c6d88').setFontColor('#ffffff');
      sheet.setFrozenRows(1);
      sheet.setRightToLeft(true);
    }
    var refCol = data.refColumn || 0;
    var added = 0;
    (data.rows || []).forEach(function (row) {
      if (refCol && sheet.getLastRow() > 1) {
        var found = sheet.getRange(2, refCol, sheet.getLastRow() - 1, 1)
          .createTextFinder(String(row[refCol - 1])).matchEntireCell(true).findNext();
        if (found) return; // منع التكرار
      }
      sheet.appendRow(row);
      added++;
    });
    return json_({ ok: true, added: added });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  var payload = JSON.stringify({ ok: true, message: 'أثر: خدمة الربط تعمل بنجاح' });
  var cb = e && e.parameter && e.parameter.callback;
  if (cb) {
    return ContentService.createTextOutput(cb + '(' + payload + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(payload).setMimeType(ContentService.MimeType.JSON);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
