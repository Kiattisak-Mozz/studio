"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Job, CostEntry } from "@/lib/types";

const STEPS = [
  { label: "Storyboard", sub: "บท + ภาพ", path: "storyboard", n: 1 },
  { label: "Images", sub: "สร้างภาพ", path: "images", n: 2 },
  { label: "Voice", sub: "เสียงพากย์", path: "voice", n: 3 },
  { label: "Render", sub: "ตัดต่อ", path: "render", n: 4 },
];

type Tone = "neutral" | "processing" | "action" | "success" | "danger";

const STATUS_INFO: Record<string, { label: string; tone: Tone }> = {
  NEW:                     { label: "New", tone: "neutral" },
  CONTENT_GENERATING:      { label: "กำลังสร้างบท…", tone: "processing" },
  WAITING_SCRIPT_APPROVAL: { label: "รอตรวจบท", tone: "action" },
  SCRIPT_APPROVED:         { label: "อนุมัติบทแล้ว", tone: "success" },
  SCRIPT_REJECTED:         { label: "ตีกลับบท", tone: "danger" },
  IMAGES_GENERATING:       { label: "กำลังสร้างภาพ…", tone: "processing" },
  WAITING_IMAGE_APPROVAL:  { label: "รอตรวจภาพ", tone: "action" },
  IMAGES_APPROVED:         { label: "อนุมัติภาพแล้ว", tone: "success" },
  IMAGE_REJECTED:          { label: "ตีกลับภาพ", tone: "danger" },
  VOICE_GENERATING:        { label: "กำลังสร้างเสียง…", tone: "processing" },
  VOICE_GENERATED:         { label: "เสียงพร้อม", tone: "success" },
  RENDERING:               { label: "กำลังเรนเดอร์…", tone: "processing" },
  DONE:                    { label: "เสร็จสมบูรณ์", tone: "success" },
  ERROR:                   { label: "เกิดข้อผิดพลาด", tone: "danger" },
};

const TONE_COLOR: Record<Tone, string> = {
  neutral: "var(--ink-3)",
  processing: "var(--info)",
  action: "var(--accent)",
  success: "var(--success)",
  danger: "var(--danger)",
};

/** How far the job has progressed, in step numbers (1-4). Steps below this are done. */
function reachedStep(status: string): number {
  if (["SCRIPT_APPROVED", "IMAGES_GENERATING", "WAITING_IMAGE_APPROVAL", "IMAGE_REJECTED"].includes(status)) return 2;
  if (["IMAGES_APPROVED", "VOICE_GENERATING"].includes(status)) return 3;
  if (["VOICE_GENERATED", "RENDERING"].includes(status)) return 4;
  if (status === "DONE") return 5;
  return 1;
}

const STEP_LABEL = "text-[11px] font-medium";

export default function JobLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { jobId: string };
}) {
  const pathname = usePathname();
  const [job, setJob] = useState<Job | null>(null);
  const [costs, setCosts] = useState<CostEntry[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    const res = await fetch(`/api/jobs/${params.jobId}`, { method: "DELETE" });
    if (res.ok) window.location.href = "/";
    else setDeleting(false);
  }

  useEffect(() => {
    const load = () => {
      fetch(`/api/jobs/${params.jobId}`).then((r) => r.json()).then(setJob);
      fetch(`/api/costs?jobId=${params.jobId}`).then((r) => r.json()).catch(() => []).then(setCosts);
    };
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [params.jobId]);

  const totalCost = costs.reduce((s, c) => s + c.cost_usd, 0);
  const status = job?.status ?? "";
  const info = STATUS_INFO[status] ?? { label: status || "Loading…", tone: "neutral" as Tone };
  const reached = reachedStep(status);
  const currentStep = STEPS.find((s) => pathname.includes(s.path))?.n ?? 0;

  return (
    <div className="flex" style={{ minHeight: "calc(100vh - 48px)" }}>
      <aside
        className="w-60 shrink-0 flex flex-col"
        style={{ background: "var(--surface)", borderRight: "1px solid var(--outline-subtle)" }}
      >
        {/* Job identity */}
        <div className="px-4 pt-4 pb-4" style={{ borderBottom: "1px solid var(--outline-subtle)" }}>
          <a href="/" className="btn btn-sm btn-ghost -ml-2 mb-3" style={{ minHeight: 26 }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            งานทั้งหมด
          </a>
          <h2 className="font-semibold truncate" style={{ color: "var(--ink)", fontSize: 14, letterSpacing: "-0.01em" }}>
            {job?.product_name ?? "Loading…"}
          </h2>
          <div className="flex items-center justify-between gap-2 mt-2.5">
            <span
              className={`badge ${info.tone === "processing" ? "is-processing" : ""}`}
              style={{
                background: `color-mix(in oklch, ${TONE_COLOR[info.tone]} 16%, transparent)`,
                color: TONE_COLOR[info.tone],
              }}
            >
              <span className="badge-dot" style={{ background: TONE_COLOR[info.tone] }} />
              {info.label}
            </span>
            <a
              href={`/jobs/${params.jobId}/edit`}
              aria-current={pathname.endsWith("/edit") ? "page" : undefined}
              className="btn btn-ghost shrink-0"
              style={{ minHeight: 26, padding: "0.25rem 0.4rem", color: pathname.endsWith("/edit") ? "var(--accent)" : "var(--ink-3)" }}
              title="แก้ข้อมูลสินค้า"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
              </svg>
              <span className="text-xs">แก้ข้อมูล</span>
            </a>
          </div>
        </div>

        {/* Step rail */}
        <nav className="flex-1 p-3 space-y-1" aria-label="ขั้นตอนการผลิต">
          {STEPS.map((step, i) => {
            const active = step.n === currentStep;
            const done = step.n < reached;
            const upcoming = step.n > reached && !active;
            const href = `/jobs/${params.jobId}/${step.path}`;
            return (
              <div key={step.path} className="relative">
                {/* connector line */}
                {i < STEPS.length - 1 && (
                  <span
                    className="absolute left-[27px] top-[38px] w-px h-[14px]"
                    style={{ background: done ? "var(--accent)" : "var(--outline-subtle)" }}
                    aria-hidden="true"
                  />
                )}
                <a
                  href={href}
                  aria-current={active ? "step" : undefined}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-[10px] transition-colors"
                  style={{
                    background: active ? "var(--accent-bg)" : "transparent",
                    border: active
                      ? "1px solid color-mix(in oklch, var(--accent) 30%, transparent)"
                      : "1px solid transparent",
                  }}
                  onMouseOver={(e) => { if (!active) e.currentTarget.style.background = "var(--raised)"; }}
                  onMouseOut={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
                >
                  <span
                    className="grid place-items-center rounded-full text-xs font-bold shrink-0 transition-colors"
                    style={{
                      width: 24, height: 24,
                      background: active ? "var(--accent)" : done ? "color-mix(in oklch, var(--accent) 22%, transparent)" : "var(--sunken)",
                      color: active ? "var(--accent-ink)" : done ? "var(--accent)" : "var(--ink-3)",
                      border: upcoming ? "1px solid var(--outline-subtle)" : "none",
                    }}
                  >
                    {done ? (
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                    ) : step.n}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium truncate" style={{ color: active ? "var(--accent)" : upcoming ? "var(--ink-3)" : "var(--ink)" }}>
                      {step.label}
                    </span>
                    <span className="block text-[11px] truncate" style={{ color: "var(--ink-3)" }}>{step.sub}</span>
                  </span>
                </a>
              </div>
            );
          })}
        </nav>

        {/* Cost tracker */}
        <div className="p-4" style={{ borderTop: "1px solid var(--outline-subtle)" }}>
          <div className="flex items-baseline justify-between mb-2">
            <span className={STEP_LABEL} style={{ color: "var(--ink-3)" }}>ค่าใช้จ่าย</span>
            <span className="text-[11px] tnum" style={{ color: "var(--ink-3)" }}>${totalCost.toFixed(4)}</span>
          </div>
          <p className="font-semibold tnum" style={{ color: "var(--ink)", fontSize: 18, letterSpacing: "-0.02em" }}>
            ฿{(totalCost * 35).toFixed(2)}
          </p>
          {costs.length > 0 && (
            <div className="mt-3 space-y-1 max-h-40 overflow-auto pr-1">
              {costs.map((c, i) => (
                <div key={i} className="flex justify-between text-[11px]" style={{ color: "var(--ink-3)" }}>
                  <span className="truncate">{c.step}{c.scene_number ? ` · s${c.scene_number}` : ""}</span>
                  <span className="shrink-0 ml-2 tnum">${c.cost_usd.toFixed(4)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Delete job — two-step confirm to prevent accidents */}
        <div className="p-3" style={{ borderTop: "1px solid var(--outline-subtle)" }}>
          {!confirmingDelete ? (
            <button onClick={() => setConfirmingDelete(true)} className="btn btn-sm btn-ghost w-full justify-start"
              style={{ color: "var(--ink-3)" }}
              onMouseOver={(e) => (e.currentTarget.style.color = "var(--danger)")}
              onMouseOut={(e) => (e.currentTarget.style.color = "var(--ink-3)")}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
              </svg>
              ลบงานนี้
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px]" style={{ color: "var(--ink-2)" }}>ลบถาวร — รูป เสียง วิดีโอ และค่าใช้จ่ายของงานนี้จะหายหมด</p>
              <div className="flex gap-2">
                <button onClick={handleDelete} disabled={deleting} className="btn btn-sm flex-1"
                  style={{ background: "var(--danger)", color: "var(--bg)", fontWeight: 600 }}>
                  {deleting ? (<><span className="spinner" />…</>) : "ลบเลย"}
                </button>
                <button onClick={() => setConfirmingDelete(false)} disabled={deleting} className="btn btn-sm btn-secondary">ยกเลิก</button>
              </div>
            </div>
          )}
        </div>
      </aside>

      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
