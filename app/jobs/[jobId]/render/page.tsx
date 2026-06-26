"use client";
import { useEffect, useRef, useState } from "react";
import { Job, Scene } from "@/lib/types";

function Gate({ jobId }: { jobId: string }) {
  return (
    <div className="p-8">
      <div className="panel px-6 py-12 text-center max-w-md mx-auto">
        <p className="text-sm mb-3" style={{ color: "var(--ink-2)" }}>ต้องอนุมัติ Voice ก่อนจึงจะ Render ได้</p>
        <a href={`/jobs/${jobId}/voice`} className="btn btn-secondary btn-sm">← ไป Voice</a>
      </div>
    </div>
  );
}

export default function RenderPage({ params }: { params: { jobId: string } }) {
  const [job, setJob] = useState<Job | null>(null);
  const [rendering, setRendering] = useState<number | null>(null);
  const [uploading, setUploading] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [sourcePaths, setSourcePaths] = useState<Record<number, string>>({});
  const fileRefs = useRef<Record<number, HTMLInputElement>>({});

  const reload = () => fetch(`/api/jobs/${params.jobId}`).then((r) => r.json()).then(setJob);
  useEffect(() => { reload(); }, []);

  if (!job) return <div className="p-8"><div className="panel is-processing" style={{ height: 120 }} /></div>;
  if (!job.voice_approved) return <Gate jobId={params.jobId} />;

  const scenes = job.storyboard!.scenes;

  async function uploadVideoFromPath(sceneNumber: number) {
    const srcPath = sourcePaths[sceneNumber];
    if (!srcPath) return;
    setUploading(sceneNumber);
    const res = await fetch(`/api/jobs/${params.jobId}/upload-video/${sceneNumber}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source_path: srcPath }),
    });
    const data = await res.json();
    setUploading(null);
    if (!res.ok) setErrors((e) => ({ ...e, [sceneNumber]: data.error }));
    else await reload();
  }

  async function uploadVideoFile(sceneNumber: number, file: File) {
    setUploading(sceneNumber);
    const buf = await file.arrayBuffer();
    const res = await fetch(`/api/jobs/${params.jobId}/upload-video/${sceneNumber}`, {
      method: "POST",
      headers: { "Content-Type": "video/mp4" },
      body: buf,
    });
    const data = await res.json();
    setUploading(null);
    if (!res.ok) setErrors((e) => ({ ...e, [sceneNumber]: data.error }));
    else await reload();
  }

  async function renderScene(sceneNumber: number) {
    setRendering(sceneNumber);
    setErrors((e) => ({ ...e, [sceneNumber]: "" }));
    try {
      const res = await fetch(`/api/jobs/${params.jobId}/render/${sceneNumber}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) setErrors((e) => ({ ...e, [sceneNumber]: data.error }));
      else await reload();
    } finally {
      setRendering(null);
    }
  }

  const doneScenes = scenes.filter((s) => s.rendered_path);

  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-xl font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.02em" }}>Render</h1>
        <p className="text-sm mt-1" style={{ color: "var(--ink-2)" }}>
          video + เสียง + คำบรรยาย word-by-word → Remotion → scene_final.mp4
          <span className="tnum ml-2" style={{ color: "var(--ink-3)" }}>{doneScenes.length}/{scenes.length}</span>
        </p>
      </div>

      {/* How-to */}
      <div className="panel p-4 mb-5 text-xs space-y-1.5">
        <p className="font-semibold mb-1.5" style={{ color: "var(--ink)" }}>วิดีโอจาก Runway</p>
        <p style={{ color: "var(--ink-2)" }}>• <strong>เลือกไฟล์</strong> — เลือก .mp4 จาก Runway โดยตรง</p>
        <p style={{ color: "var(--ink-2)" }}>• <strong>Local path</strong> — วาง path ไฟล์ในเครื่องนี้ เช่น <code className="px-1 rounded" style={{ background: "var(--sunken)", color: "var(--ink)" }}>C:\Downloads\runway_out.mp4</code></p>
        <p style={{ color: "var(--ink-2)" }}>• <strong>ไม่มีวิดีโอ</strong> — render ได้เลย จะได้พื้นดำ + เสียง + คำบรรยาย (สำหรับ test)</p>
      </div>

      <div className="space-y-4 mb-6">
        {scenes.map((scene: Scene) => {
          const busy = rendering === scene.scene_number;
          return (
            <div key={scene.scene_number} className="panel overflow-hidden">
              <div className="p-4">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="badge badge-accent tnum" style={{ fontWeight: 700 }}>{scene.scene_number}</span>
                      <span className="text-xs truncate" style={{ color: "var(--ink-3)" }}>{scene.duration_sec}s · {scene.scene_goal}</span>
                    </div>
                    <h3 className="text-sm font-semibold truncate" style={{ color: "var(--ink)" }}>{scene.scene_name}</h3>
                  </div>
                  {scene.rendered_path
                    ? <span className="badge badge-success shrink-0">✓ เสร็จ</span>
                    : <span className="badge badge-neutral shrink-0">รอ render</span>}
                </div>

                {/* Asset status */}
                <div className="flex gap-2 text-xs mb-3 flex-wrap">
                  <span className={`badge ${scene.audio_path ? "badge-accent" : "badge-neutral"}`}>
                    {scene.audio_path ? "✓ เสียง" : "✗ เสียง"}
                  </span>
                  <span className="badge badge-neutral">✓ คำบรรยาย · {scene.caption_style ?? "karaoke"}</span>
                </div>

                {/* Video upload */}
                <div className="well p-3 mb-3 space-y-2">
                  <p className="field-label" style={{ marginBottom: 2 }}>วิดีโอจาก Runway (optional)</p>
                  <div className="flex gap-2 items-center flex-wrap">
                    <label className="btn btn-sm btn-secondary cursor-pointer shrink-0">
                      เลือกไฟล์
                      <input type="file" accept="video/*" className="hidden"
                        ref={(el) => { if (el) fileRefs.current[scene.scene_number] = el; }}
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadVideoFile(scene.scene_number, f); }} />
                    </label>
                    <span className="text-xs" style={{ color: "var(--ink-3)" }}>หรือ</span>
                    <input type="text" className="field flex-1" style={{ minWidth: 160, padding: "0.4rem 0.7rem" }}
                      placeholder="C:\Downloads\runway_scene_01.mp4"
                      value={sourcePaths[scene.scene_number] || ""}
                      onChange={(e) => setSourcePaths((s) => ({ ...s, [scene.scene_number]: e.target.value }))} />
                    {sourcePaths[scene.scene_number] && (
                      <button onClick={() => uploadVideoFromPath(scene.scene_number)} disabled={uploading === scene.scene_number}
                        className="btn btn-sm btn-secondary shrink-0">
                        {uploading === scene.scene_number ? (<><span className="spinner" />…</>) : "คัดลอก"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Caption */}
                <div className="well p-2.5 text-xs mb-3">
                  <span style={{ color: "var(--ink-3)" }}>คำบรรยาย ({scene.caption_style ?? "karaoke"}): </span>
                  <span style={{ color: "var(--ink)" }}>&quot;{scene.voiceover_th}&quot;</span>
                </div>

                {/* Render */}
                <button onClick={() => renderScene(scene.scene_number)} disabled={busy || !scene.audio_path}
                  className={`btn w-full ${scene.rendered_path ? "btn-secondary" : "btn-primary"}`}>
                  {busy ? (<><span className="spinner" />กำลัง render… (1–3 นาที)</>) : scene.rendered_path ? "↻ render ใหม่" : "Render Scene"}
                </button>

                {!scene.audio_path && (
                  <p className="text-xs mt-1.5 text-center" style={{ color: "var(--accent)" }}>ต้องสร้างเสียงก่อน</p>
                )}

                {errors[scene.scene_number] && (
                  <div role="alert" className="text-xs rounded-[10px] p-2.5 mt-2 whitespace-pre-wrap font-mono" style={{ background: "var(--danger-bg)", border: "1px solid color-mix(in oklch, var(--danger) 30%, transparent)", color: "var(--danger)" }}>
                    {errors[scene.scene_number]}
                  </div>
                )}
              </div>

              {/* Preview */}
              {scene.rendered_path && (
                <div className="p-4 flex gap-4 items-start" style={{ borderTop: "1px solid var(--outline-subtle)", background: "var(--sunken)" }}>
                  <video src={scene.rendered_path} controls className="w-28 rounded-[10px]" style={{ aspectRatio: "9/16", border: "1px solid var(--outline-subtle)" }} />
                  <div>
                    <p className="text-sm font-medium mb-2 inline-flex items-center gap-1.5" style={{ color: "var(--success)" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
                      {scene.rendered_path.split("/").pop()}
                    </p>
                    <a href={scene.rendered_path} download className="btn btn-sm btn-primary">⬇ ดาวน์โหลด</a>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Final concat */}
      {doneScenes.length > 1 && (
        <div className="panel p-5">
          <h2 className="text-sm font-semibold mb-1.5" style={{ color: "var(--ink)" }}>
            รวมทุก Scene เป็น final_video.mp4 <span className="tnum" style={{ color: "var(--ink-3)" }}>({doneScenes.length} scenes)</span>
          </h2>
          <p className="text-xs mb-3" style={{ color: "var(--ink-2)" }}>รัน FFmpeg command นี้ใน terminal:</p>
          <div className="well p-3 font-mono text-xs overflow-x-auto" style={{ color: "var(--ink-2)" }}>
            {`ffmpeg ${doneScenes.map((s) => `-i "${s.rendered_path}"`).join(" ")} -filter_complex "concat=n=${doneScenes.length}:v=1:a=1[v][a]" -map "[v]" -map "[a]" public/jobs/${params.jobId}/final_video.mp4`}
          </div>
        </div>
      )}
    </div>
  );
}
