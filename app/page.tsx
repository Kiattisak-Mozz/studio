"use client";
import { useEffect, useState } from "react";
import { Job, CostEntry } from "@/lib/types";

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

const STEP_MAP: Record<string, string> = {
  NEW: "/storyboard",
  WAITING_SCRIPT_APPROVAL: "/storyboard",
  SCRIPT_REJECTED: "/storyboard",
  SCRIPT_APPROVED: "/images",
  WAITING_IMAGE_APPROVAL: "/images",
  IMAGE_REJECTED: "/images",
  IMAGES_APPROVED: "/voice",
  VOICE_GENERATING: "/voice",
  VOICE_GENERATED: "/render",
  RENDERING: "/render",
  DONE: "/render",
};

function StatusBadge({ status }: { status: string }) {
  const info = STATUS_INFO[status] ?? { label: status, tone: "neutral" as Tone };
  const color = TONE_COLOR[info.tone];
  return (
    <span
      className={`badge ${info.tone === "processing" ? "is-processing" : ""}`}
      style={{ background: `color-mix(in oklch, ${color} 16%, transparent)`, color }}
    >
      <span className="badge-dot" style={{ background: color }} />
      {info.label}
    </span>
  );
}

export default function Dashboard() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [costs, setCosts] = useState<CostEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/jobs").then((r) => r.json()),
      fetch("/api/costs").then((r) => r.json()).catch(() => []),
    ]).then(([j, c]) => {
      setJobs(j);
      setCosts(c);
      setLoading(false);
    });
  }, []);

  const totalCost = costs.reduce((s, c) => s + c.cost_usd, 0);

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 mb-7">
        <div>
          <h1 className="text-2xl font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.03em" }}>งานทั้งหมด</h1>
          <p className="text-sm mt-1" style={{ color: "var(--ink-2)" }}>
            วิดีโอรีวิวสินค้า{!loading && jobs.length > 0 ? ` · ${jobs.length} งาน` : ""}
          </p>
        </div>
        {totalCost > 0 && (
          <div className="text-right">
            <p className="text-[11px]" style={{ color: "var(--ink-3)" }}>ใช้ไปทั้งหมด</p>
            <p className="text-sm font-semibold tnum" style={{ color: "var(--ink-2)" }}>฿{(totalCost * 35).toFixed(2)}</p>
          </div>
        )}
      </div>

      {/* Loading skeletons */}
      {loading && (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="panel px-5 py-4 is-processing" style={{ height: 86 }} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && jobs.length === 0 && (
        <div className="panel px-6 py-16 text-center fade-rise">
          <div className="grid place-items-center mx-auto mb-4 rounded-full" style={{ width: 52, height: 52, background: "var(--accent-bg)" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 7h9l5 5-5 5H5z" /><path d="M19 12h2" />
            </svg>
          </div>
          <h2 className="text-base font-semibold" style={{ color: "var(--ink)" }}>เริ่มงานวิดีโอแรกของคุณ</h2>
          <p className="text-sm mt-1 mb-5 max-w-sm mx-auto" style={{ color: "var(--ink-2)" }}>
            ใส่ข้อมูลสินค้า แล้วระบบจะสร้าง Storyboard, ภาพ, เสียง และวิดีโอให้ทีละขั้น
          </p>
          <a href="/jobs/new" className="btn btn-primary btn-lg">สร้าง Job แรก</a>
        </div>
      )}

      {/* Job list */}
      {!loading && jobs.length > 0 && (
        <div className="space-y-2.5">
          {jobs.map((job) => {
            const jobCost = costs.filter((c) => c.job_id === job.id).reduce((s, c) => s + c.cost_usd, 0);
            const sceneCount = job.storyboard?.scenes.length ?? 0;
            const doneScenes = job.storyboard?.scenes.filter((s) => s.scene_status === "render_done").length ?? 0;
            const pct = sceneCount > 0 ? Math.round((doneScenes / sceneCount) * 100) : 0;
            return (
              <a
                key={job.id}
                href={`/jobs/${job.id}${STEP_MAP[job.status] ?? "/storyboard"}`}
                className="group panel flex items-center gap-5 px-5 py-4 transition-colors"
                style={{ outline: "none" }}
                onMouseOver={(e) => (e.currentTarget.style.borderColor = "var(--outline)")}
                onMouseOut={(e) => (e.currentTarget.style.borderColor = "var(--outline-subtle)")}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <StatusBadge status={job.status} />
                    <span className="text-xs" style={{ color: "var(--ink-3)" }}>{job.platform}</span>
                  </div>
                  <h2
                    className="font-medium truncate transition-colors"
                    style={{ color: "var(--ink)", fontSize: 15.5, letterSpacing: "-0.01em" }}
                    onMouseOver={(e) => (e.currentTarget.style.color = "var(--accent)")}
                    onMouseOut={(e) => (e.currentTarget.style.color = "var(--ink)")}
                  >
                    {job.product_name}
                  </h2>
                  <p className="text-xs mt-0.5 truncate" style={{ color: "var(--ink-3)" }}>
                    {job.product_type}{job.target_audience ? ` · ${job.target_audience}` : ""}
                  </p>
                  {sceneCount > 0 && (
                    <div className="flex items-center gap-2 mt-2.5 max-w-[240px]">
                      <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--sunken)" }}>
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: pct === 100 ? "var(--success)" : "var(--accent)" }} />
                      </div>
                      <span className="text-[11px] tnum shrink-0" style={{ color: "var(--ink-3)" }}>{doneScenes}/{sceneCount}</span>
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0 flex flex-col items-end gap-1">
                  {jobCost > 0 && (
                    <span className="text-xs tnum" style={{ color: "var(--ink-2)" }}>฿{(jobCost * 35).toFixed(2)}</span>
                  )}
                  <span className="text-[11px]" style={{ color: "var(--ink-3)" }}>
                    {new Date(job.created_at).toLocaleDateString("th-TH", { day: "numeric", month: "short" })}
                  </span>
                  <svg className="mt-1 transition-transform group-hover:translate-x-0.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
