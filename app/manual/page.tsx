"use client";
import { useState } from "react";

type CaptionStyle = "karaoke" | "pop";

const SAMPLE_JSON = `[
  { "word": "ใน", "start": 0.0, "end": 0.3 },
  { "word": "เมือง", "start": 0.3, "end": 0.7 },
  { "word": "ที่", "start": 0.7, "end": 0.9 },
  { "word": "ทุกคน", "start": 0.9, "end": 1.4 }
]`;

export default function ManualRenderPage() {
  const [video, setVideo] = useState<File | null>(null);
  const [audio, setAudio] = useState<File | null>(null);
  const [json, setJson] = useState("");
  const [captionStyle, setCaptionStyle] = useState<CaptionStyle>("karaoke");
  const [fps, setFps] = useState("30");
  const [width, setWidth] = useState("1080");
  const [height, setHeight] = useState("1920");
  const [audioStartSec, setAudioStartSec] = useState("0");

  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ rendered_path: string; word_count: number; durationSec: number } | null>(null);

  let jsonError = "";
  let wordCount = 0;
  if (json.trim()) {
    try {
      const parsed = JSON.parse(json);
      const arr = Array.isArray(parsed)
        ? parsed
        : parsed.wordTimestamps ?? parsed.words ??
          (Array.isArray(parsed.segments) ? parsed.segments.flatMap((s: { words?: unknown[] }) => s.words ?? []) : []);
      wordCount = Array.isArray(arr) ? arr.length : 0;
      if (wordCount === 0) jsonError = "ไม่พบคำใน JSON (ต้องเป็น [{word,start,end}] หรือ {wordTimestamps|words|segments})";
    } catch (e) {
      jsonError = `JSON ไม่ถูกต้อง: ${e instanceof Error ? e.message : String(e)}`;
    }
  }

  const canRender = !rendering && json.trim() !== "" && !jsonError;

  async function loadJsonFile(file: File) {
    setJson(await file.text());
  }

  async function render() {
    setRendering(true);
    setError("");
    setResult(null);
    try {
      const fd = new FormData();
      if (video) fd.append("video", video);
      if (audio) fd.append("audio", audio);
      fd.append("json", json);
      fd.append("captionStyle", captionStyle);
      fd.append("fps", fps);
      fd.append("width", width);
      fd.append("height", height);
      fd.append("audioStartSec", audioStartSec);

      const res = await fetch("/api/manual-render", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Render failed");
      else setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRendering(false);
    }
  }

  return (
    <div className="p-6 max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.03em" }}>Manual Render</h1>
        <p className="text-sm mt-1" style={{ color: "var(--ink-2)" }}>
          มีคลิป + เสียง + JSON (word timestamps) อยู่แล้ว → อัปให้ Remotion เรนเดอร์เป็น mp4 พร้อม caption word-by-word
        </p>
      </div>

      <div className="panel p-5 space-y-5">
        {/* Media uploads */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="field-label">คลิปวิดีโอ (optional)</label>
            <label className="btn btn-sm btn-secondary cursor-pointer">
              {video ? "เปลี่ยนไฟล์" : "เลือกวิดีโอ"}
              <input type="file" accept="video/*" className="hidden" onChange={(e) => setVideo(e.target.files?.[0] ?? null)} />
            </label>
            {video && <p className="text-xs mt-1.5 truncate" style={{ color: "var(--ink-3)" }}>{video.name}</p>}
            <p className="text-xs mt-1" style={{ color: "var(--ink-3)" }}>ไม่ใส่ก็ได้ — จะได้พื้นหลังดำ + caption</p>
          </div>
          <div>
            <label className="field-label">เสียงพูด (optional)</label>
            <label className="btn btn-sm btn-secondary cursor-pointer">
              {audio ? "เปลี่ยนไฟล์" : "เลือกเสียง"}
              <input type="file" accept="audio/*" className="hidden" onChange={(e) => setAudio(e.target.files?.[0] ?? null)} />
            </label>
            {audio && <p className="text-xs mt-1.5 truncate" style={{ color: "var(--ink-3)" }}>{audio.name}</p>}
            <p className="text-xs mt-1" style={{ color: "var(--ink-3)" }}>word timestamps ควร sync กับเสียงนี้</p>
          </div>
        </div>

        {/* JSON */}
        <div>
          <div className="flex items-center justify-between mb-1.5 gap-2 flex-wrap">
            <label className="field-label" style={{ marginBottom: 0 }}>Word Timestamps JSON</label>
            <div className="flex items-center gap-3">
              {wordCount > 0 && !jsonError && <span className="badge badge-accent">{wordCount} คำ</span>}
              <label className="text-xs cursor-pointer" style={{ color: "var(--accent)" }}>
                โหลดจากไฟล์
                <input type="file" accept=".json,application/json" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) loadJsonFile(f); }} />
              </label>
              <button className="text-xs" style={{ color: "var(--accent)" }} onClick={() => setJson(SAMPLE_JSON)}>ใส่ตัวอย่าง</button>
            </div>
          </div>
          <textarea value={json} onChange={(e) => setJson(e.target.value)} placeholder={SAMPLE_JSON} spellCheck={false}
            className="field" style={{ minHeight: 160, fontFamily: "monospace", fontSize: 12, lineHeight: 1.5 }} />
          {jsonError && <p className="text-xs mt-1.5" style={{ color: "var(--danger)" }}>{jsonError}</p>}
        </div>

        {/* Aspect ratio */}
        <div>
          <label className="field-label">สัดส่วนวิดีโอ</label>
          <div className="flex gap-2">
            {([
              { id: "9:16", w: "1080", h: "1920", desc: "แนวตั้ง · TikTok/Reels" },
              { id: "16:9", w: "1920", h: "1080", desc: "แนวนอน · YouTube" },
            ] as const).map((a) => {
              const active = width === a.w && height === a.h;
              return (
                <button key={a.id} onClick={() => { setWidth(a.w); setHeight(a.h); }}
                  className="flex-1 py-2.5 rounded-[10px] transition text-left px-3"
                  style={{
                    background: active ? "var(--accent-bg)" : "var(--raised)",
                    border: active ? "1px solid color-mix(in oklch, var(--accent) 45%, transparent)" : "1px solid var(--outline)",
                  }}>
                  <div className="text-sm font-semibold" style={{ color: active ? "var(--accent)" : "var(--ink)" }}>{a.id}</div>
                  <div className="text-xs mt-0.5" style={{ color: "var(--ink-3)" }}>{a.w}×{a.h} · {a.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Params */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="field-label">Caption style</label>
            <div className="flex gap-2">
              {(["karaoke", "pop"] as CaptionStyle[]).map((s) => (
                <button key={s} onClick={() => setCaptionStyle(s)}
                  className={`btn flex-1 ${captionStyle === s ? "btn-primary" : "btn-secondary"}`}>{s}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="field-label">FPS</label>
            <input type="number" value={fps} onChange={(e) => setFps(e.target.value)} className="field tnum" />
          </div>
          <div>
            <label className="field-label">Width × Height</label>
            <div className="flex gap-2">
              <input type="number" value={width} onChange={(e) => setWidth(e.target.value)} className="field tnum" />
              <input type="number" value={height} onChange={(e) => setHeight(e.target.value)} className="field tnum" />
            </div>
          </div>
          <div>
            <label className="field-label">Audio start (วินาที)</label>
            <input type="number" step="0.1" value={audioStartSec} onChange={(e) => setAudioStartSec(e.target.value)} className="field tnum" />
          </div>
        </div>

        <button onClick={render} disabled={!canRender} className="btn btn-primary btn-lg w-full">
          {rendering ? (<><span className="spinner" />กำลังเรนเดอร์… (1–3 นาที)</>) : "เรนเดอร์ด้วย Remotion"}
        </button>

        {error && (
          <div role="alert" className="text-xs rounded-[10px] p-3 whitespace-pre-wrap font-mono"
            style={{ background: "var(--danger-bg)", border: "1px solid color-mix(in oklch, var(--danger) 35%, transparent)", color: "var(--danger)" }}>
            {error}
          </div>
        )}
      </div>

      {result && (
        <div className="panel p-5 mt-5 flex gap-5 items-start">
          <video src={result.rendered_path} controls className="rounded-[10px]" style={{ width: 160, aspectRatio: `${width}/${height}`, border: "1px solid var(--outline-subtle)", background: "#000" }} />
          <div>
            <p className="text-sm font-medium mb-1 inline-flex items-center gap-1.5" style={{ color: "var(--success)" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
              เรนเดอร์เสร็จ
            </p>
            <p className="text-xs mb-3 tnum" style={{ color: "var(--ink-2)" }}>{result.word_count} คำ · {result.durationSec}s · {captionStyle}</p>
            <a href={result.rendered_path} download className="btn btn-sm btn-primary">⬇ ดาวน์โหลด mp4</a>
          </div>
        </div>
      )}
    </div>
  );
}
