"use client";
import { useEffect, useState } from "react";
import { Job, Scene } from "@/lib/types";

interface QAIssue { scene_number?: number; field: string; problem: string }

const PROMPT_SECTIONS = ["SHOT", "SUBJECT", "ENVIRONMENT", "LIGHTING", "CAMERA", "COLOR", "GRADE", "MOOD", "NEGATIVE"];

/** Shows how many of the 9 required prompt sections are present — the DOP/QA
 *  contract made visible per scene. Old single-call prompts score low; the new
 *  multi-agent prompts should hit 9/9. */
function PromptCheck({ prompt }: { prompt: string }) {
  const hits = PROMPT_SECTIONS.filter((s) => (prompt || "").includes(s + ":")).length;
  const ok = hits === PROMPT_SECTIONS.length;
  const color = ok ? "var(--success)" : hits === 0 ? "var(--danger)" : "var(--accent)";
  return (
    <span className="badge tnum" style={{ background: `color-mix(in oklch, ${color} 16%, transparent)`, color }}>
      {hits}/9 ส่วน
    </span>
  );
}

/** Read the narrative beat from scene_goal. New (multi-agent) scripts tag each
 *  scene hook/problem/solution/benefit/proof/cta; old single-call scripts won't
 *  match → returns null, which is itself the signal that the arc wasn't applied. */
function beatOf(goal: string): { short: string; label: string; tone: string } | null {
  const g = (goal || "").toLowerCase();
  if (g.includes("hook")) return { short: "Hook", label: "Hook · เปิดดึงความสนใจ", tone: "var(--accent)" };
  if (g.includes("cta") || g.includes("call to action")) return { short: "CTA", label: "CTA · ปลุกให้ซื้อ", tone: "var(--success)" };
  if (g.includes("problem")) return { short: "Problem", label: "Problem · ขยี้ปัญหา", tone: "var(--info)" };
  if (g.includes("solution")) return { short: "Solution", label: "Solution · ทางออก", tone: "var(--info)" };
  if (g.includes("benefit")) return { short: "Benefit", label: "Benefit · จุดเด่น", tone: "var(--info)" };
  if (g.includes("proof")) return { short: "Proof", label: "Proof · พิสูจน์", tone: "var(--info)" };
  return null;
}

const AGENTS = [
  { name: "Creative Director", role: "ล็อก Style Bible" },
  { name: "Scriptwriter", role: "เขียนบทไทย + จังหวะ" },
  { name: "DOP", role: "เขียน prompt ภาพ (EN)" },
  { name: "QA", role: "ตรวจก่อนส่ง" },
];

export default function StoryboardPage({ params }: { params: { jobId: string } }) {
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [lastCost, setLastCost] = useState<{ cost_usd: number; tokens: { input: number; output: number } } | null>(null);
  const [qaIssues, setQaIssues] = useState<QAIssue[] | null>(null);
  const [error, setError] = useState("");
  const [creditWarn, setCreditWarn] = useState(false);

  const reload = () => fetch(`/api/jobs/${params.jobId}`).then((r) => r.json()).then(setJob);

  useEffect(() => { reload(); }, []);

  async function generate() {
    setGenerating(true);
    setError("");
    setCreditWarn(false);
    try {
      const res = await fetch(`/api/jobs/${params.jobId}/storyboard`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) { setError(data.error); setCreditWarn(!!data.insufficient_credit); return; }
      setLastCost({ cost_usd: data.cost_usd, tokens: data.tokens });
      setQaIssues(data.qa_issues ?? []);
      await reload();
    } catch (e) {
      setError(String(e));
    } finally {
      setGenerating(false);
    }
  }

  async function setStatus(status: string, approved: boolean) {
    setLoading(true);
    await fetch(`/api/jobs/${params.jobId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, storyboard_approved: approved }),
    });
    await reload();
    setLoading(false);
    if (approved) window.location.href = `/jobs/${params.jobId}/images`;
  }

  if (!job) return <div className="p-8"><div className="panel is-processing" style={{ height: 120 }} /></div>;

  const sb = job.storyboard;

  return (
    <div className="p-6 max-w-3xl">
      {/* Page header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.02em" }}>Storyboard</h1>
          <p className="text-sm mt-1" style={{ color: "var(--ink-2)" }}>ทีม AI สร้างบท → ตรวจ → อนุมัติ ก่อนไปสร้างภาพ</p>
        </div>
        <div className="flex gap-2 shrink-0">
          {!sb && (
            <button onClick={generate} disabled={generating} className="btn btn-primary">
              {generating ? (<><span className="spinner" />กำลังสร้าง…</>) : "สร้าง Storyboard"}
            </button>
          )}
          {sb && !job.storyboard_approved && (
            <button onClick={generate} disabled={generating} className="btn btn-secondary">
              {generating ? (<><span className="spinner" />…</>) : "สร้างใหม่"}
            </button>
          )}
        </div>
      </div>

      {error && creditWarn && (
        <div role="alert" className="rounded-[10px] p-4 mb-4" style={{ background: "var(--danger-bg)", border: "1px solid color-mix(in oklch, var(--danger) 40%, transparent)" }}>
          <div className="flex items-start gap-2.5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 mt-0.5" aria-hidden="true"><path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /></svg>
            <div>
              <p className="text-sm font-semibold mb-0.5" style={{ color: "var(--danger)" }}>เครดิต OpenAI ไม่พอ</p>
              <p className="text-sm" style={{ color: "color-mix(in oklch, var(--danger) 70%, var(--ink))" }}>{error}</p>
              <a href="https://platform.openai.com/settings/organization/billing" target="_blank" rel="noreferrer"
                className="btn btn-sm btn-secondary mt-2.5">ไปหน้า Billing ของ OpenAI →</a>
            </div>
          </div>
        </div>
      )}

      {error && !creditWarn && (
        <div role="alert" className="rounded-[10px] p-4 mb-4 text-sm" style={{ background: "var(--danger-bg)", border: "1px solid color-mix(in oklch, var(--danger) 35%, transparent)", color: "var(--danger)" }}>
          {error}
        </div>
      )}

      {/* Generating — show the multi-agent pipeline running */}
      {generating && (
        <div className="panel p-6 mb-4">
          <p className="text-sm font-medium mb-4" style={{ color: "var(--ink)" }}>ทีม AI กำลังทำงาน…</p>
          <div className="space-y-2.5">
            {AGENTS.map((a, i) => (
              <div key={a.name} className="flex items-center gap-3 is-processing" style={{ animationDelay: `${i * 180}ms` }}>
                <span className="spinner" style={{ color: "var(--accent)" }} />
                <span className="text-sm" style={{ color: "var(--ink)" }}>{a.name}</span>
                <span className="text-xs" style={{ color: "var(--ink-3)" }}>{a.role}</span>
              </div>
            ))}
          </div>
          <p className="text-xs mt-4" style={{ color: "var(--ink-3)" }}>อาจใช้เวลา 15–40 วินาที</p>
        </div>
      )}

      {/* QA result from the pipeline */}
      {!generating && qaIssues !== null && (
        qaIssues.length === 0 ? (
          <div className="rounded-[10px] px-4 py-3 mb-4 flex items-center gap-2.5 text-sm" style={{ background: "var(--success-bg)", color: "var(--success)" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
            QA ผ่านทุกข้อ — จำนวน scene, duration, ภาษา prompt และความครบถ้วนถูกต้อง
          </div>
        ) : (
          <div className="rounded-[10px] p-4 mb-4" style={{ background: "var(--danger-bg)", border: "1px solid color-mix(in oklch, var(--danger) 30%, transparent)" }}>
            <p className="text-sm font-semibold mb-2" style={{ color: "var(--danger)" }}>QA พบ {qaIssues.length} จุดที่ควรดูก่อนอนุมัติ</p>
            <ul className="space-y-1">
              {qaIssues.map((q, i) => (
                <li key={i} className="text-xs" style={{ color: "color-mix(in oklch, var(--danger) 70%, var(--ink))" }}>
                  • {q.scene_number ? `Scene ${q.scene_number} · ` : ""}{q.field}: {q.problem}
                </li>
              ))}
            </ul>
          </div>
        )
      )}

      {/* Cost info */}
      {lastCost && !generating && (
        <div className="well px-4 py-3 mb-4 flex gap-5 text-xs flex-wrap" style={{ color: "var(--ink-2)" }}>
          <span>ค่าใช้จ่าย <strong className="tnum" style={{ color: "var(--ink)" }}>${lastCost.cost_usd.toFixed(4)}</strong></span>
          <span>Input <strong className="tnum" style={{ color: "var(--ink)" }}>{lastCost.tokens.input.toLocaleString()}</strong></span>
          <span>Output <strong className="tnum" style={{ color: "var(--ink)" }}>{lastCost.tokens.output.toLocaleString()}</strong></span>
        </div>
      )}

      {sb && !generating && (
        <>
          {/* Summary — title + style bible concept */}
          <div className="panel p-5 mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-4">
              <div>
                <p className="field-label">ชื่อวิดีโอ</p>
                <p className="text-sm font-semibold" style={{ color: "var(--ink)" }}>{sb.video_title}</p>
              </div>
              <div>
                <p className="field-label">Concept · Style Bible</p>
                <p className="text-sm" style={{ color: "var(--ink-2)" }}>{sb.concept}</p>
              </div>
            </div>

            {sb.risky_claims_detected?.length > 0 && (
              <div className="rounded-[10px] p-3 mb-3" style={{ background: "var(--danger-bg)" }}>
                <p className="text-xs font-semibold mb-1" style={{ color: "var(--danger)" }}>เคลมที่เสี่ยง</p>
                {sb.risky_claims_detected.map((c, i) => (
                  <p key={i} className="text-xs" style={{ color: "color-mix(in oklch, var(--danger) 70%, var(--ink))" }}>• {c}</p>
                ))}
              </div>
            )}

            {sb.safe_claim_notes?.length > 0 && (
              <div className="rounded-[10px] p-3 mb-3" style={{ background: "var(--info-bg)" }}>
                <p className="text-xs font-semibold mb-1" style={{ color: "var(--info)" }}>โน้ตการปรับเคลมให้ปลอดภัย</p>
                {sb.safe_claim_notes.map((c, i) => (
                  <p key={i} className="text-xs" style={{ color: "color-mix(in oklch, var(--info) 65%, var(--ink))" }}>• {c}</p>
                ))}
              </div>
            )}

            <div className="well p-3 mb-3">
              <p className="field-label">สคริปต์</p>
              <p className="text-sm leading-relaxed" style={{ color: "var(--ink-2)" }}>{sb.script_th}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="well p-3">
                <p className="field-label">คำบรรยาย</p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--ink-2)" }}>{sb.caption_th}</p>
              </div>
              <div className="well p-3">
                <p className="field-label">CTA</p>
                <p className="text-xs" style={{ color: "var(--ink-2)" }}>{sb.cta_th}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {sb.hashtags?.map((h, i) => (
                    <span key={i} className="badge badge-neutral">{h}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Story arc — see at a glance whether Hook → … → CTA was applied */}
          <div className="panel p-3.5 mb-3">
            <p className="field-label" style={{ marginBottom: 8 }}>โครงเล่าเรื่อง (story arc)</p>
            {sb.scenes.some((s) => beatOf(s.scene_goal)) ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                {sb.scenes.map((s, i) => {
                  const b = beatOf(s.scene_goal);
                  const tone = b?.tone ?? "var(--ink-3)";
                  return (
                    <span key={s.scene_number} className="flex items-center gap-1.5">
                      <span className="badge tnum" style={{ background: `color-mix(in oklch, ${tone} 16%, transparent)`, color: tone }}>
                        {s.scene_number}. {b?.short ?? "—"}
                      </span>
                      {i < sb.scenes.length - 1 && <span style={{ color: "var(--ink-3)" }}>→</span>}
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs" style={{ color: "var(--ink-3)" }}>
                งานนี้ยังไม่มี beat กำกับ (สร้างด้วยโค้ดเก่า) — กด “สร้างใหม่” เพื่อให้ทีม AI วางโครง Hook → Problem/Solution → CTA ให้
              </p>
            )}
          </div>

          {/* Scenes */}
          <p className="text-xs font-semibold mb-3" style={{ color: "var(--ink-3)" }}>{sb.scenes.length} Scenes</p>
          <div className="mb-6 space-y-2.5">
            {sb.scenes.map((scene: Scene) => (
              <div key={scene.scene_number} className="panel p-4">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="badge badge-accent tnum" style={{ fontWeight: 700 }}>{scene.scene_number}</span>
                      {(() => {
                        const b = beatOf(scene.scene_goal);
                        return b ? (
                          <span className="badge" style={{ background: `color-mix(in oklch, ${b.tone} 16%, transparent)`, color: b.tone, fontWeight: 600 }}>{b.label}</span>
                        ) : null;
                      })()}
                      <span className="text-xs truncate" style={{ color: "var(--ink-3)" }}>{scene.time_range} · {scene.scene_goal}</span>
                    </div>
                    <h3 className="text-sm font-semibold" style={{ color: "var(--ink)" }}>{scene.scene_name}</h3>
                  </div>
                  <span className="text-xs tnum shrink-0" style={{ color: "var(--ink-3)" }}>{scene.duration_sec}s</span>
                </div>

                {/* Voiceover (Thai) */}
                <div className="well p-2.5 text-xs mb-2">
                  <p className="field-label" style={{ marginBottom: 4 }}>เสียงพากย์ (ไทย)</p>
                  <p className="leading-relaxed" style={{ color: "var(--ink-2)" }}>{scene.voiceover_th}</p>
                </div>

                {/* The REAL prompt sent to gpt-image-1 (English, structured) */}
                <div className="well p-2.5 text-xs mb-2">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <p className="field-label" style={{ marginBottom: 0 }}>Image Prompt · EN → ส่งเข้า gpt-image-1</p>
                    <PromptCheck prompt={scene.image_prompt_en} />
                  </div>
                  <p className="leading-relaxed font-mono" style={{ color: "var(--ink-2)", fontSize: 11.5, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                    {scene.image_prompt_en || "— ยังไม่มี prompt —"}
                  </p>
                  {scene.visual_description_th && (
                    <p className="mt-2 pt-2" style={{ color: "var(--ink-3)", borderTop: "1px solid var(--outline-subtle)" }}>
                      ไอเดียภาพ (ไทย): {scene.visual_description_th}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs flex-wrap">
                  <span className="badge badge-accent">caption · {scene.caption_style ?? "karaoke"}</span>
                  <span style={{ color: "var(--ink-3)" }}>คำบรรยายสร้างอัตโนมัติ word-by-word จากเสียงพากย์</span>
                </div>
              </div>
            ))}
          </div>

          {/* Approve / Reject */}
          {!job.storyboard_approved ? (
            <div className="flex gap-3 sticky bottom-0 pt-4 pb-2" style={{ background: "linear-gradient(to top, var(--bg) 75%, transparent)" }}>
              <button onClick={() => setStatus("SCRIPT_APPROVED", true)} disabled={loading} className="btn btn-success btn-lg flex-1">
                {loading ? (<><span className="spinner" />…</>) : "อนุมัติ → ไปสร้างภาพ"}
              </button>
              <button onClick={() => setStatus("SCRIPT_REJECTED", false)} disabled={loading} className="btn btn-danger-ghost btn-lg">
                ตีกลับ
              </button>
            </div>
          ) : (
            <div className="rounded-[10px] flex items-center gap-3 p-4" style={{ background: "var(--success-bg)" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
              <div>
                <p className="text-sm font-medium" style={{ color: "var(--success)" }}>อนุมัติ Storyboard แล้ว</p>
                <a href={`/jobs/${params.jobId}/images`} className="text-xs" style={{ color: "color-mix(in oklch, var(--success) 80%, var(--ink))", textDecoration: "underline" }}>
                  ไปขั้นตอนสร้างภาพ →
                </a>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
