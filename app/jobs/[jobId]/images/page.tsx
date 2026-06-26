"use client";
import { useEffect, useState } from "react";
import { Job, Scene } from "@/lib/types";

function Gate({ jobId }: { jobId: string }) {
  return (
    <div className="p-8">
      <div className="panel px-6 py-12 text-center max-w-md mx-auto">
        <p className="text-sm mb-3" style={{ color: "var(--ink-2)" }}>ต้องอนุมัติ Storyboard ก่อนจึงจะสร้างภาพได้</p>
        <a href={`/jobs/${jobId}/storyboard`} className="btn btn-secondary btn-sm">← ไป Storyboard</a>
      </div>
    </div>
  );
}

export default function ImagesPage({ params }: { params: { jobId: string } }) {
  const [job, setJob] = useState<Job | null>(null);
  const [generating, setGenerating] = useState<Set<number>>(new Set());
  const [errors, setErrors] = useState<Record<number, string>>({});

  const reload = () => fetch(`/api/jobs/${params.jobId}`).then((r) => r.json()).then(setJob);
  useEffect(() => { reload(); }, []);

  if (!job) return <div className="p-8"><div className="panel is-processing" style={{ height: 120 }} /></div>;
  if (!job.storyboard_approved) return <Gate jobId={params.jobId} />;

  const scenes = job.storyboard!.scenes;

  async function generateImage(sceneNumber: number) {
    // Each scene tracks its own in-flight state, so generating several at once
    // never overwrites another's indicator (the concurrent-click glitch).
    setGenerating((g) => new Set(g).add(sceneNumber));
    setErrors((e) => ({ ...e, [sceneNumber]: "" }));
    try {
      const res = await fetch(`/api/jobs/${params.jobId}/images/${sceneNumber}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) setErrors((e) => ({ ...e, [sceneNumber]: data.error }));
      else await reload();
    } catch (e) {
      setErrors((er) => ({ ...er, [sceneNumber]: String(e) }));
    } finally {
      setGenerating((g) => { const n = new Set(g); n.delete(sceneNumber); return n; });
    }
  }

  async function generateAll() {
    for (const scene of scenes) {
      if (!scene.image_url) await generateImage(scene.scene_number);
    }
  }

  const busyCount = generating.size;

  async function approveAll() {
    await fetch(`/api/jobs/${params.jobId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "IMAGES_APPROVED", images_approved: true }),
    });
    window.location.href = `/jobs/${params.jobId}/voice`;
  }

  const allDone = scenes.every((s) => s.image_url);
  const doneCount = scenes.filter((s) => s.image_url).length;

  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.02em" }}>Images</h1>
          <p className="text-sm mt-1" style={{ color: "var(--ink-2)" }}>
            สร้างภาพนิ่งทีละ Scene ด้วย gpt-image-1 · ดูก่อนอนุมัติ
            <span className="tnum ml-2" style={{ color: "var(--ink-3)" }}>{doneCount}/{scenes.length}</span>
          </p>
        </div>
        <button onClick={generateAll} disabled={busyCount > 0 || allDone} className="btn btn-primary shrink-0">
          {busyCount > 0 ? (<><span className="spinner" />กำลังสร้าง {busyCount} รูป…</>) : "สร้างทั้งหมด"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 mb-6">
        {scenes.map((scene: Scene) => {
          const busy = generating.has(scene.scene_number);
          return (
            <div key={scene.scene_number} className="panel overflow-hidden">
              <div className="flex gap-4 p-4">
                {/* Preview */}
                <div className="w-28 h-48 shrink-0 rounded-[10px] overflow-hidden grid place-items-center"
                  style={{ background: "var(--sunken)", border: "1px solid var(--outline-subtle)" }}>
                  {scene.image_url ? (
                    <img src={scene.image_url} alt={scene.scene_name} className="w-full h-full object-cover" />
                  ) : busy ? (
                    <span className="spinner" style={{ color: "var(--accent)" }} />
                  ) : (
                    <span className="text-xs text-center px-2" style={{ color: "var(--ink-3)" }}>ยังไม่มีภาพ</span>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="badge badge-accent tnum" style={{ fontWeight: 700 }}>{scene.scene_number}</span>
                        <span className="text-xs truncate" style={{ color: "var(--ink-3)" }}>{scene.time_range} · {scene.scene_goal}</span>
                      </div>
                      <h3 className="text-sm font-semibold truncate" style={{ color: "var(--ink)" }}>{scene.scene_name}</h3>
                    </div>
                    <button onClick={() => generateImage(scene.scene_number)} disabled={busy}
                      className={`btn btn-sm shrink-0 ${scene.image_url ? "btn-secondary" : "btn-primary"}`}>
                      {busy ? (<><span className="spinner" />…</>) : scene.image_url ? "↻ สร้างใหม่" : "สร้างภาพ"}
                    </button>
                  </div>

                  <div className="well p-2.5 text-xs mb-2">
                    <p className="field-label" style={{ marginBottom: 4 }}>Image Prompt (EN)</p>
                    <p className="leading-relaxed line-clamp-3" style={{ color: "var(--ink-2)" }}>{scene.image_prompt_en}</p>
                  </div>

                  {errors[scene.scene_number] && (
                    <div role="alert" className="text-xs rounded-[10px] p-2.5" style={{ background: "var(--danger-bg)", border: "1px solid color-mix(in oklch, var(--danger) 30%, transparent)", color: "var(--danger)" }}>
                      {errors[scene.scene_number]}
                    </div>
                  )}

                  {scene.image_url && (
                    <a href={scene.image_url} target="_blank" rel="noreferrer" className="text-xs inline-flex items-center gap-1" style={{ color: "var(--accent)" }}>
                      เปิดภาพใน tab ใหม่
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M7 7h10v10" /></svg>
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {allDone && !job.images_approved && (
        <div className="sticky bottom-0 pt-4 pb-2" style={{ background: "linear-gradient(to top, var(--bg) 75%, transparent)" }}>
          <button onClick={approveAll} className="btn btn-success btn-lg w-full">อนุมัติภาพทั้งหมด → ไปสร้างเสียง</button>
        </div>
      )}

      {job.images_approved && (
        <div className="rounded-[10px] flex items-center gap-3 p-4" style={{ background: "var(--success-bg)" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
          <div>
            <p className="text-sm font-medium" style={{ color: "var(--success)" }}>อนุมัติภาพแล้ว</p>
            <a href={`/jobs/${params.jobId}/voice`} className="text-xs" style={{ color: "color-mix(in oklch, var(--success) 80%, var(--ink))", textDecoration: "underline" }}>ไปขั้นตอนสร้างเสียง →</a>
          </div>
        </div>
      )}
    </div>
  );
}
