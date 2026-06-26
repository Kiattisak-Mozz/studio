"use client";
import { useEffect, useState } from "react";
import { Job, Scene } from "@/lib/types";

function Gate({ jobId }: { jobId: string }) {
  return (
    <div className="p-8">
      <div className="panel px-6 py-12 text-center max-w-md mx-auto">
        <p className="text-sm mb-3" style={{ color: "var(--ink-2)" }}>ต้องอนุมัติ Images ก่อนจึงจะสร้างเสียงได้</p>
        <a href={`/jobs/${jobId}/images`} className="btn btn-secondary btn-sm">← ไป Images</a>
      </div>
    </div>
  );
}

export default function VoicePage({ params }: { params: { jobId: string } }) {
  const [job, setJob] = useState<Job | null>(null);
  const [generating, setGenerating] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [playing, setPlaying] = useState<number | null>(null);

  const reload = () => fetch(`/api/jobs/${params.jobId}`).then((r) => r.json()).then(setJob);
  useEffect(() => { reload(); }, []);

  if (!job) return <div className="p-8"><div className="panel is-processing" style={{ height: 120 }} /></div>;
  if (!job.images_approved) return <Gate jobId={params.jobId} />;

  const scenes = job.storyboard!.scenes;

  async function generateVoice(sceneNumber: number) {
    setGenerating(sceneNumber);
    setErrors((e) => ({ ...e, [sceneNumber]: "" }));
    try {
      const res = await fetch(`/api/jobs/${params.jobId}/voice/${sceneNumber}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) setErrors((e) => ({ ...e, [sceneNumber]: data.error }));
      else await reload();
    } finally {
      setGenerating(null);
    }
  }

  async function generateAll() {
    for (const scene of scenes) {
      if (!scene.audio_path) await generateVoice(scene.scene_number);
    }
  }

  async function approve() {
    await fetch(`/api/jobs/${params.jobId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "VOICE_GENERATED", voice_approved: true }),
    });
    window.location.href = `/jobs/${params.jobId}/render`;
  }

  function playAudio(sceneNumber: number, audioPath: string) {
    const audio = new Audio(audioPath);
    setPlaying(sceneNumber);
    audio.play();
    audio.onended = () => setPlaying(null);
  }

  const allDone = scenes.every((s) => s.audio_path);
  const doneCount = scenes.filter((s) => s.audio_path).length;

  return (
    <div className="p-6 max-w-3xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.02em" }}>Voice</h1>
          <p className="text-sm mt-1" style={{ color: "var(--ink-2)" }}>
            สร้างเสียงพากย์ไทยด้วย Gemini TTS · ฟังก่อนอนุมัติ
            <span className="tnum ml-2" style={{ color: "var(--ink-3)" }}>{doneCount}/{scenes.length}</span>
          </p>
        </div>
        <button onClick={generateAll} disabled={generating !== null || allDone} className="btn btn-primary shrink-0">
          {generating !== null ? (<><span className="spinner" />Scene {generating}…</>) : "สร้างทั้งหมด"}
        </button>
      </div>

      <div className="space-y-3 mb-6">
        {scenes.map((scene: Scene) => {
          const busy = generating === scene.scene_number;
          const isPlaying = playing === scene.scene_number;
          return (
            <div key={scene.scene_number} className="panel p-4">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="badge badge-accent tnum" style={{ fontWeight: 700 }}>{scene.scene_number}</span>
                    <span className="text-xs" style={{ color: "var(--ink-3)" }}>{scene.time_range}</span>
                  </div>
                  <h3 className="text-sm font-medium truncate" style={{ color: "var(--ink)" }}>{scene.scene_name}</h3>
                </div>
                <div className="flex gap-2 shrink-0">
                  {scene.audio_path && (
                    <button onClick={() => playAudio(scene.scene_number, scene.audio_path!)}
                      className={`btn btn-sm ${isPlaying ? "btn-primary" : "btn-secondary"}`}>
                      {isPlaying ? "▶ กำลังเล่น…" : "▶ ฟัง"}
                    </button>
                  )}
                  <button onClick={() => generateVoice(scene.scene_number)} disabled={busy}
                    className={`btn btn-sm ${scene.audio_path ? "btn-secondary" : "btn-primary"}`}>
                    {busy ? (<><span className="spinner" />…</>) : scene.audio_path ? "↻ สร้างใหม่" : "สร้างเสียง"}
                  </button>
                </div>
              </div>

              <div className="well p-3 text-sm leading-relaxed mb-2" style={{ color: "var(--ink-2)" }}>
                {scene.voiceover_th}
              </div>

              {(scene.timeline?.voice?.[0]?.tone || job.storyboard?.voice_direction_th) && (
                <p className="text-xs italic" style={{ color: "var(--ink-3)" }}>
                  {scene.timeline?.voice?.[0]?.tone || job.storyboard?.voice_direction_th}
                </p>
              )}

              {scene.sync && (
                <div className="flex gap-3 mt-2 text-xs items-center flex-wrap" style={{ color: "var(--ink-3)" }}>
                  <span className="tnum">Target {scene.sync.target_voice_duration_sec}s</span>
                  {scene.sync.actual_voice_duration_sec && (
                    <span className="tnum" style={{ color: "var(--accent)" }}>Actual {scene.sync.actual_voice_duration_sec}s</span>
                  )}
                  {scene.word_timestamps?.length ? (
                    <span className="badge badge-accent">✓ {scene.word_timestamps.length} คำ · Whisper aligned</span>
                  ) : scene.audio_path ? (
                    <span style={{ color: "var(--ink-3)" }}>คำ: ใช้ fallback (ไม่มี Whisper)</span>
                  ) : null}
                </div>
              )}

              {errors[scene.scene_number] && (
                <div role="alert" className="text-xs rounded-[10px] p-2.5 mt-2" style={{ background: "var(--danger-bg)", border: "1px solid color-mix(in oklch, var(--danger) 30%, transparent)", color: "var(--danger)" }}>
                  {errors[scene.scene_number]}
                </div>
              )}

              {scene.audio_path && (
                <audio controls className="w-full h-8 mt-2" style={{ filter: "invert(1) hue-rotate(180deg)" }}>
                  <source src={scene.audio_path} />
                </audio>
              )}
            </div>
          );
        })}
      </div>

      {allDone && !job.voice_approved && (
        <div className="sticky bottom-0 pt-4 pb-2" style={{ background: "linear-gradient(to top, var(--bg) 75%, transparent)" }}>
          <button onClick={approve} className="btn btn-success btn-lg w-full">อนุมัติเสียงทั้งหมด → ไป Render</button>
        </div>
      )}

      {job.voice_approved && (
        <div className="rounded-[10px] flex items-center gap-3 p-4" style={{ background: "var(--success-bg)" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
          <div>
            <p className="text-sm font-medium" style={{ color: "var(--success)" }}>อนุมัติเสียงแล้ว</p>
            <a href={`/jobs/${params.jobId}/render`} className="text-xs" style={{ color: "color-mix(in oklch, var(--success) 80%, var(--ink))", textDecoration: "underline" }}>ไปขั้นตอน Render →</a>
          </div>
        </div>
      )}
    </div>
  );
}
