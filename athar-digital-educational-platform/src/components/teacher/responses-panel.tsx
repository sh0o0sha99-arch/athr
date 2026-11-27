"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ClipboardList, Download, ExternalLink, Eye, Printer, Save, Sparkles, Trash2 } from "lucide-react";
import { adminCall, errorMessage } from "@/lib/client";
import { downloadCSV } from "@/lib/analytics";
import { STAGE_LABELS, STAGES, cn, formatDateTime, signed, type ResponseRecord, type Stage } from "@/lib/shared";
import { Chip, EmptyState, Modal, PathBadge, SheetBadge, Spinner, StatusBadge, useConfirm } from "../ui";

const PAGE_SIZE = 12;

export function ResponsesPanel({
  rows,
  reportHref,
  sinceMs = 0,
  onUpdate,
  onDelete,
}: {
  rows: ResponseRecord[];
  reportHref: string;
  /** لإبراز الاستجابات التي وصلت بعد آخر زيارة للمعلمة */
  sinceMs?: number;
  onUpdate: (r: ResponseRecord) => void;
  onDelete: (id: number) => void;
}) {
  const [stage, setStage] = useState<"" | Stage>("");
  const [page, setPage] = useState(0);
  const [newOnly, setNewOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const freshCount = useMemo(
    () => (sinceMs ? rows.filter((r) => new Date(r.createdAt).getTime() > sinceMs).length : 0),
    [rows, sinceMs],
  );
  const scoped = useMemo(() => (newOnly && sinceMs ? rows.filter((r) => new Date(r.createdAt).getTime() > sinceMs) : rows), [rows, newOnly, sinceMs]);
  const list = useMemo(() => (stage ? scoped.filter((r) => r.stage === stage) : scoped), [scoped, stage]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const slice = list.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const selected = selectedId === null ? null : (rows.find((r) => r.id === selectedId) ?? null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(["", ...STAGES] as ("" | Stage)[]).map((s) => (
            <button
              key={s || "all"}
              type="button"
              onClick={() => {
                setStage(s);
                setPage(0);
              }}
              className={cn(
                "rounded-xl px-3 py-1.5 text-sm font-bold transition",
                stage === s ? "bg-orchid text-blush shadow" : "bg-white text-plum ring-1 ring-lilac hover:bg-lilac-100",
              )}
            >
              {s ? STAGE_LABELS[s] : "الكل"}
              <span className="mr-1.5 text-xs opacity-75">{s ? rows.filter((r) => r.stage === s).length : rows.length}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {freshCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setNewOnly((v) => !v);
                setPage(0);
              }}
              className={cn("clay-btn-soft clay-btn-sm", newOnly && "!bg-emerald-50 !text-emerald-800 !border-emerald-300")}
            >
              <Sparkles size={14} /> جديد منذ زيارتكِ ({freshCount})
            </button>
          )}
          <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => downloadCSV(list, `athar-responses-${new Date().toISOString().slice(0, 10)}.csv`)}>
            <Download size={15} /> تصدير CSV
          </button>
          <Link href={reportHref} className="clay-btn clay-btn-sm">
            <Printer size={15} /> طباعة التقرير
          </Link>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={ClipboardList} title="لا توجد استجابات مطابقة" text="جرّبي تغيير الفلاتر، أو انتظري إرسال الطالبات لاستجاباتهن." />
      ) : (
        <div className="clay-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table-clay w-full min-w-[1080px] text-sm">
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>الطالبة</th>
                  <th>الوحدة</th>
                  <th>المسار</th>
                  <th>المرحلة / المهارة</th>
                  <th>الدرجة</th>
                  <th>الحالة</th>
                  <th>قبلي ← بعدي</th>
                  <th>العمل</th>
                  <th>Google Sheets</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {slice.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap text-xs text-plum/80">{formatDateTime(r.createdAt)}</td>
                    <td>
                      <p className="font-bold text-deep">{r.studentName}</p>
                      <p className="text-xs text-mauve">{r.section}</p>
                    </td>
                    <td className="max-w-[170px]">
                      <p className="truncate text-deep" title={r.unitTitle}>
                        {r.unitTitle}
                      </p>
                    </td>
                    <td>
                      <PathBadge path={r.path} />
                    </td>
                    <td className="max-w-[220px]">
                      <p className="font-bold text-plum">{STAGE_LABELS[r.stage]}</p>
                      {r.skillTitle && (
                        <p className="truncate text-xs text-plum/70" title={r.skillTitle}>
                          {r.skillTitle}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      {r.percent !== null ? <span className="font-extrabold text-deep">{r.percent}%</span> : <span className="text-mauve">—</span>}
                      {r.teacherScore !== null && <p className="text-[11px] font-bold text-emerald-700">المعلمة: {r.teacherScore}</p>}
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="whitespace-nowrap">
                      {r.prePercent !== null || r.postPercent !== null ? (
                        <span className="text-xs font-bold text-plum">
                          {r.prePercent ?? "—"}% ← {r.postPercent ?? "—"}%
                        </span>
                      ) : (
                        <span className="text-mauve">—</span>
                      )}
                      {r.improvement !== null && (
                        <Chip tone={r.improvement > 0 ? "success" : r.improvement === 0 ? "lilac" : "warning"} className="mr-1.5">
                          {signed(r.improvement)}
                        </Chip>
                      )}
                    </td>
                    <td>
                      {r.workLink ? (
                        <a href={r.workLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-plum underline-offset-4 hover:underline">
                          <ExternalLink size={14} /> فتح
                        </a>
                      ) : r.workDescription ? (
                        <span className="text-xs text-plum/70">وصف مكتوب</span>
                      ) : (
                        <span className="text-mauve">—</span>
                      )}
                    </td>
                    <td>
                      <SheetBadge status={r.sheetStatus} />
                    </td>
                    <td>
                      <button type="button" className="clay-btn-soft clay-btn-sm" onClick={() => setSelectedId(r.id)}>
                        <Eye size={14} /> عرض
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-lilac/50 bg-lilac-50 px-4 py-3 text-sm">
            <span className="font-bold text-mauve">
              صفحة {current + 1} من {pages} • {list.length} استجابة
            </span>
            <div className="flex gap-2">
              <button type="button" className="clay-btn-soft clay-btn-sm" disabled={current === 0} onClick={() => setPage(current - 1)}>
                <ChevronRight size={15} /> السابق
              </button>
              <button type="button" className="clay-btn-soft clay-btn-sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                التالي <ChevronLeft size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal open={selected !== null} onClose={() => setSelectedId(null)} title="تفاصيل الاستجابة" wide>
        {selected && (
          <ResponseDetails
            key={selected.id}
            record={selected}
            onUpdate={onUpdate}
            onDelete={(id) => {
              onDelete(id);
              setSelectedId(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function ResponseDetails({
  record: r,
  onUpdate,
  onDelete,
}: {
  record: ResponseRecord;
  onUpdate: (r: ResponseRecord) => void;
  onDelete: (id: number) => void;
}) {
  const [score, setScore] = useState(r.teacherScore === null ? "" : String(r.teacherScore));
  const [note, setNote] = useState(r.teacherNote ?? "");
  const [busy, setBusy] = useState<"" | "save" | "delete">("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const { confirm, dialog } = useConfirm();

  async function save() {
    setBusy("save");
    setMsg(null);
    try {
      const res = await adminCall<{ response: ResponseRecord }>("review", {
        id: r.id,
        teacherScore: score === "" ? null : Number(score),
        teacherNote: note,
      });
      onUpdate(res.response);
      setMsg({ ok: true, text: "تم حفظ التقييم ✓" });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  async function remove() {
    const ok = await confirm({
      title: "حذف الاستجابة",
      message: `هل تريدين حذف استجابة «${r.studentName}» نهائياً من المنصة؟ (لن تتأثر بيانات Google Sheets)`,
      confirmLabel: "حذف نهائي",
      danger: true,
    });
    if (!ok) return;
    setBusy("delete");
    try {
      await adminCall("delete-response", { id: r.id });
      onDelete(r.id);
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
      setBusy("");
    }
  }

  const info: [string, React.ReactNode][] = [
    ["الطالبة", r.studentName],
    ["الشعبة", r.section],
    ["الوحدة", r.unitTitle],
    ["المسار", <PathBadge key="p" path={r.path} />],
    ["المرحلة", STAGE_LABELS[r.stage]],
    ["المهارة", r.skillTitle ?? "—"],
    ["الدرجة", r.score !== null && r.maxScore !== null ? `${r.score} من ${r.maxScore}` : "—"],
    ["النسبة", r.percent !== null ? `${r.percent}%` : "—"],
    ["الحالة", <StatusBadge key="s" status={r.status} />],
    ["الاختبار القبلي", r.prePercent !== null ? `${r.prePercent}%` : "—"],
    ["الاختبار البعدي", r.postPercent !== null ? `${r.postPercent}%` : "—"],
    ["مقدار التحسن", r.improvement !== null ? signed(r.improvement) : "—"],
    ["التاريخ", formatDateTime(r.createdAt)],
    ["Google Sheets", <SheetBadge key="g" status={r.sheetStatus} />],
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {info.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-lilac-50 px-3 py-2 ring-1 ring-lilac/50">
            <p className="text-[11px] font-bold text-mauve">{k}</p>
            <div className="text-sm font-bold text-deep">{v}</div>
          </div>
        ))}
      </div>

      {r.breakdown && r.breakdown.length > 0 && (
        <div className="clay-panel p-4">
          <p className="mb-2 text-sm font-extrabold text-plum">تحليل المهارات</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {r.breakdown.map((b) => (
              <div key={b.skillId} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-lilac/50">
                <span className="truncate">{b.title}</span>
                <span className="font-extrabold text-plum">
                  {b.correct}/{b.total}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {(r.workLink || r.workDescription || r.workType) && (
        <div className="clay-panel space-y-2 p-4">
          <p className="text-sm font-extrabold text-plum">العمل المقدّم {r.workType ? `— ${r.workType}` : ""}</p>
          {r.workLink && (
            <a href={r.workLink} target="_blank" rel="noopener noreferrer" dir="ltr" className="flex items-center gap-2 break-all font-bold text-plum underline-offset-4 hover:underline">
              <ExternalLink size={15} className="shrink-0" /> {r.workLink}
            </a>
          )}
          {r.workDescription && <p className="whitespace-pre-wrap rounded-xl bg-white p-3 text-sm leading-7 text-deep ring-1 ring-lilac/50">{r.workDescription}</p>}
        </div>
      )}

      {r.answers.length > 0 && (
        <div className="clay-panel p-4">
          <p className="mb-2 text-sm font-extrabold text-plum">الإجابات ({r.answers.length})</p>
          <ol className="max-h-72 space-y-2 overflow-y-auto pl-1">
            {r.answers.map((a, i) => (
              <li
                key={i}
                className={cn(
                  "rounded-xl px-3 py-2 text-sm ring-1",
                  a.correct === undefined ? "bg-white ring-lilac/50" : a.correct ? "bg-emerald-50 ring-emerald-200" : "bg-rose-50 ring-rose-200",
                )}
              >
                <p className="font-bold text-deep">
                  {i + 1}. {a.q}
                </p>
                <p className="whitespace-pre-wrap text-plum/85">← {a.a}</p>
                {a.correct === false && a.expected && <p className="text-xs font-bold text-emerald-800">الصحيح: {a.expected}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="clay-panel space-y-3 p-4">
        <p className="text-sm font-extrabold text-plum">تقييم المعلمة وملاحظاتها</p>
        <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
          <input
            type="number"
            min={0}
            max={100}
            className="clay-input"
            placeholder="الدرجة من 100"
            value={score}
            onChange={(e) => setScore(e.target.value)}
          />
          <textarea rows={2} className="clay-input" placeholder="تغذية راجعة للطالبة أو ملاحظة للتوثيق..." value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {msg && <p className={cn("rounded-xl px-3 py-2 text-sm font-medium", msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800")}>{msg.text}</p>}
        <div className="flex flex-wrap justify-between gap-2">
          <button type="button" className="clay-btn clay-btn-sm" onClick={save} disabled={busy !== ""}>
            {busy === "save" ? <Spinner /> : <Save size={15} />} حفظ التقييم
          </button>
          <button type="button" className="clay-btn-soft clay-btn-danger clay-btn-sm" onClick={remove} disabled={busy !== ""}>
            {busy === "delete" ? <Spinner /> : <Trash2 size={15} />} حذف الاستجابة
          </button>
        </div>
      </div>
      <p className="text-center text-[11px] text-mauve" dir="ltr">
        ref: {r.ref}
      </p>
      {dialog}
    </div>
  );
}
