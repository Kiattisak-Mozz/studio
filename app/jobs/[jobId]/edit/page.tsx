"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Job } from "@/lib/types";
import ProductFields, { ProductForm } from "@/app/_components/ProductFields";

export default function EditJobPage({ params }: { params: { jobId: string } }) {
  const router = useRouter();
  const [form, setForm] = useState<ProductForm | null>(null);
  const [hasStoryboard, setHasStoryboard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/jobs/${params.jobId}`).then((r) => r.json()).then((job: Job) => {
      setHasStoryboard(!!job.storyboard);
      setForm({
        product_name: job.product_name ?? "",
        product_type: job.product_type ?? "",
        target_audience: job.target_audience ?? "",
        selling_points: (job.selling_points ?? []).join("\n"),
        product_image_url: job.product_image_url ?? "",
        character_image_url: job.character_image_url ?? "",
        brand_tone: job.brand_tone ?? "",
        video_length: job.video_length ?? 30,
        scene_count: job.scene_count ?? 5,
        platform: job.platform ?? "TikTok Shop",
        presenter_mode: job.presenter_mode ?? "NARRATOR_ONLY",
        cta: job.cta ?? "",
        claim_evidence: job.claim_evidence ?? "",
        motion_mode: job.motion_mode ?? "subtle",
      });
    });
  }, [params.jobId]);

  const update = (key: keyof ProductForm, val: string | number) =>
    setForm((f) => (f ? { ...f, [key]: val } : f));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/jobs/${params.jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          selling_points: form.selling_points.split("\n").map((s) => s.trim()).filter(Boolean),
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(`บันทึกไม่สำเร็จ (HTTP ${res.status}) ${t.slice(0, 200)}`);
      }
      // If there's no storyboard yet, just go make one. If there is, ask whether
      // to redesign it from the edited data — don't silently leave it stale.
      if (hasStoryboard) {
        setSaving(false);
        setSaved(true);
      } else {
        router.push(`/jobs/${params.jobId}/storyboard`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  }

  async function regenerate() {
    setRegenerating(true);
    setError("");
    try {
      const res = await fetch(`/api/jobs/${params.jobId}/storyboard`, { method: "POST" });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(`สร้าง Storyboard ใหม่ไม่สำเร็จ (HTTP ${res.status}) ${t.slice(0, 200)}`);
      }
      router.push(`/jobs/${params.jobId}/storyboard`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setRegenerating(false);
    }
  }

  if (!form) {
    return <div className="p-6 max-w-2xl mx-auto"><div className="panel is-processing" style={{ height: 160 }} /></div>;
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <div className="mb-6">
        <a href={`/jobs/${params.jobId}/storyboard`} className="btn btn-sm btn-ghost -ml-2 mb-3">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          กลับไป Storyboard
        </a>
        <h1 className="text-2xl font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.03em" }}>แก้ข้อมูลสินค้า</h1>
        <p className="text-sm mt-1" style={{ color: "var(--ink-2)" }}>แก้ข้อมูลที่กรอกผิดได้ที่นี่ แล้วบันทึก</p>
      </div>

      {saved ? (
        /* After save: ask whether to redesign the storyboard from the new data */
        <div className="panel p-5 fade-rise">
          <div className="flex items-center gap-2.5 mb-1.5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
            <h2 className="text-base font-semibold" style={{ color: "var(--ink)" }}>บันทึกข้อมูลแล้ว</h2>
          </div>
          <p className="text-sm mb-1" style={{ color: "var(--ink-2)" }}>
            ข้อมูลเปลี่ยนไปแล้ว แต่ <strong style={{ color: "var(--ink)" }}>Storyboard เดิมยังอิงข้อมูลเก่าอยู่</strong> —
            อยากให้ทีม AI ออกแบบ Storyboard ใหม่จากข้อมูลนี้เลยไหม?
          </p>
          <p className="text-xs mb-4" style={{ color: "var(--ink-3)" }}>สร้างใหม่จะยิง OpenAI จริง (~$0.02–0.05) และต้องอนุมัติบทใหม่อีกครั้ง</p>

          {error && (
            <div role="alert" className="rounded-[10px] p-3 mb-3 text-sm" style={{ background: "var(--danger-bg)", border: "1px solid color-mix(in oklch, var(--danger) 35%, transparent)", color: "var(--danger)" }}>
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button onClick={regenerate} disabled={regenerating} className="btn btn-primary btn-lg flex-1">
              {regenerating ? (<><span className="spinner" /> กำลังออกแบบใหม่…</>) : "สร้าง Storyboard ใหม่"}
            </button>
            <a href={`/jobs/${params.jobId}/storyboard`} className="btn btn-secondary btn-lg">ไว้ก่อน</a>
          </div>
        </div>
      ) : (
        <>
          {hasStoryboard && (
            <div className="rounded-[10px] p-3.5 mb-4 text-sm flex items-start gap-2.5"
              style={{ background: "var(--info-bg)", border: "1px solid color-mix(in oklch, var(--info) 30%, transparent)", color: "var(--info)" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 mt-0.5" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>
              <span style={{ color: "color-mix(in oklch, var(--info) 75%, var(--ink))" }}>
                งานนี้มี Storyboard อยู่แล้ว — พอกดบันทึก ระบบจะถามว่าจะให้ <strong>ออกแบบ Storyboard ใหม่</strong> จากข้อมูลนี้เลยไหม
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <ProductFields form={form} update={update} />

            {error && (
              <div role="alert" className="rounded-[10px] p-3.5 text-sm" style={{ background: "var(--danger-bg)", border: "1px solid color-mix(in oklch, var(--danger) 35%, transparent)", color: "var(--danger)" }}>
                {error}
              </div>
            )}

            <div className="sticky bottom-0 pt-3 pb-1 flex gap-3" style={{ background: "linear-gradient(to top, var(--bg) 72%, transparent)" }}>
              <button type="submit" disabled={saving} className="btn btn-primary btn-lg flex-1">
                {saving ? (<><span className="spinner" /> กำลังบันทึก…</>) : "บันทึกข้อมูล"}
              </button>
              <a href={`/jobs/${params.jobId}/storyboard`} className="btn btn-secondary btn-lg">ยกเลิก</a>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
