"use client";
import { useState } from "react";

export interface ProductForm {
  product_name: string;
  product_type: string;
  target_audience: string;
  selling_points: string; // newline-separated in the form; split to string[] on submit
  product_image_url: string;
  character_image_url: string;
  brand_tone: string;
  video_length: number;
  scene_count: number;
  platform: string;
  presenter_mode: string;
  cta: string;
  claim_evidence: string;
  motion_mode: string;
}

export const EMPTY_PRODUCT_FORM: ProductForm = {
  product_name: "",
  product_type: "อาหารแมว",
  target_audience: "เจ้าของแมวในไทย",
  selling_points: "",
  product_image_url: "",
  character_image_url: "",
  brand_tone: "สดใส เป็นธรรมชาติ น่าเชื่อถือ",
  video_length: 30,
  scene_count: 5,
  platform: "TikTok Shop",
  presenter_mode: "NARRATOR_ONLY",
  cta: "กดดูรายละเอียดและกดตะกร้าได้เลยนะคะ",
  claim_evidence: "",
  motion_mode: "subtle",
};

function ImagePreview({ url, shape }: { url: string; shape: "square" | "circle" }) {
  const [lightbox, setLightbox] = useState(false);
  const [errored, setErrored] = useState(false);
  if (!url) return null;

  return (
    <>
      <div className="mt-2.5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => !errored && setLightbox(true)}
          className={`w-14 h-14 ${shape === "circle" ? "rounded-full" : "rounded-lg"} overflow-hidden grid place-items-center shrink-0`}
          style={{ background: "var(--sunken)", border: "1px solid var(--outline)" }}
        >
          {!errored ? (
            <img src={url} alt="" className={`w-full h-full ${shape === "circle" ? "object-cover" : "object-contain"}`} onError={() => setErrored(true)} />
          ) : (
            <span className="text-xs" style={{ color: "var(--danger)" }}>โหลดไม่ได้</span>
          )}
        </button>
        <span className="text-xs truncate" style={{ color: "var(--ink-3)", maxWidth: "calc(100% - 4.5rem)" }}>{url}</span>
      </div>
      {lightbox && (
        <div className="fixed inset-0 grid place-items-center p-8"
          style={{ zIndex: "var(--z-modal)" as React.CSSProperties["zIndex"], background: "oklch(0 0 0 / 0.82)", backdropFilter: "blur(4px)" }}
          onClick={() => setLightbox(false)}>
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <img src={url} alt="" className="max-w-[88vw] max-h-[82vh] rounded-xl object-contain" style={{ boxShadow: "var(--shadow-3)" }} />
            <button onClick={() => setLightbox(false)} className="btn btn-sm btn-secondary absolute -top-3 -right-3 rounded-full"
              style={{ width: 32, height: 32, padding: 0, minHeight: 0 }} aria-label="ปิด">✕</button>
          </div>
        </div>
      )}
    </>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="panel p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.01em" }}>{title}</h2>
        {hint && <p className="text-xs mt-0.5" style={{ color: "var(--ink-3)" }}>{hint}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

/** The product-info form body, shared by the create (new job) and edit flows.
 *  Parent owns state; this only renders fields and reports changes. */
export default function ProductFields({
  form,
  update,
}: {
  form: ProductForm;
  update: (key: keyof ProductForm, val: string | number) => void;
}) {
  return (
    <>
      <Section title="สินค้า" hint="ข้อมูลหลักที่ใช้เขียนบทและสร้างภาพ">
        <div>
          <label className="field-label" htmlFor="product_name">ชื่อสินค้า <span style={{ color: "var(--accent)" }}>*</span></label>
          <input id="product_name" className="field" required value={form.product_name}
            onChange={(e) => update("product_name", e.target.value)} placeholder="เช่น Purina Pro Plan Adult Chicken" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="product_type">ประเภทสินค้า</label>
            <input id="product_type" className="field" value={form.product_type}
              onChange={(e) => update("product_type", e.target.value)} placeholder="อาหารแมว, สกินแคร์, …" />
          </div>
          <div>
            <label className="field-label" htmlFor="target_audience">กลุ่มเป้าหมาย</label>
            <input id="target_audience" className="field" value={form.target_audience}
              onChange={(e) => update("target_audience", e.target.value)} placeholder="เจ้าของแมวในไทย" />
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="selling_points">จุดเด่นสินค้า <span style={{ color: "var(--ink-3)" }}>(ทีละบรรทัด)</span></label>
          <textarea id="selling_points" className="field" style={{ height: 96 }} value={form.selling_points}
            onChange={(e) => update("selling_points", e.target.value)}
            placeholder={"โปรตีนจากไก่เป็นส่วนผสมหลัก\nมี Probiotic + Omega 3&6\nสำหรับแมวโต 1-7 ปี"} />
        </div>
        <div>
          <label className="field-label" htmlFor="brand_tone">โทนแบรนด์</label>
          <input id="brand_tone" className="field" value={form.brand_tone} onChange={(e) => update("brand_tone", e.target.value)} />
        </div>
      </Section>

      <Section title="รูปสินค้า" hint="ไม่บังคับ — ถ้ามี ระบบจะคงบรรจุภัณฑ์/ฉลากให้ตรงของจริง">
        <div>
          <label className="field-label" htmlFor="product_image_url">Product Image URL <span style={{ color: "var(--ink-3)" }}>(รูปบรรจุภัณฑ์)</span></label>
          <input id="product_image_url" className="field" value={form.product_image_url}
            onChange={(e) => update("product_image_url", e.target.value)} placeholder="https://…" />
          <ImagePreview url={form.product_image_url} shape="square" />
        </div>
        <p className="text-xs flex items-start gap-2" style={{ color: "var(--ink-3)" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 mt-0.5" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>
          presenter (คน/สัตว์หน้าสินค้า) ระบบจะ <strong style={{ color: "var(--ink-2)" }}>สร้างเป็นตัวละครใหม่ด้วย AI</strong> ไม่ใช้รูปคน/สัตว์จริง เพื่อเลี่ยงปัญหาลิขสิทธิ์และสิทธิ์ในภาพบุคคล
        </p>
      </Section>

      <Section title="ตั้งค่าวิดีโอ">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="field-label" htmlFor="platform">แพลตฟอร์ม</label>
            <select id="platform" className="field" value={form.platform} onChange={(e) => update("platform", e.target.value)}>
              <option>TikTok Shop</option>
              <option>Shopee</option>
              <option>Facebook Reels</option>
              <option>Instagram Reels</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="video_length">ความยาว (วินาที)</label>
            <input id="video_length" type="number" className="field tnum" value={form.video_length}
              onChange={(e) => update("video_length", +e.target.value)} min={15} max={60} />
          </div>
          <div>
            <label className="field-label" htmlFor="scene_count">จำนวน Scene</label>
            <input id="scene_count" type="number" className="field tnum" value={form.scene_count}
              onChange={(e) => update("scene_count", +e.target.value)} min={3} max={8} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="presenter_mode">โหมดผู้นำเสนอ</label>
            <select id="presenter_mode" className="field" value={form.presenter_mode} onChange={(e) => update("presenter_mode", e.target.value)}>
              <option value="NARRATOR_ONLY">เสียงบรรยายอย่างเดียว</option>
              <option value="CHARACTER_SPEAKING">ตัวละครพูดเอง</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="cta">CTA ปิดคลิป</label>
            <input id="cta" className="field" value={form.cta} onChange={(e) => update("cta", e.target.value)} />
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="claim_evidence">หลักฐานเคลม <span style={{ color: "var(--ink-3)" }}>(ถ้ามี)</span></label>
          <input id="claim_evidence" className="field" value={form.claim_evidence}
            onChange={(e) => update("claim_evidence", e.target.value)} placeholder="ผ่านการทดสอบโดย…, อ้างอิงจาก…" />
        </div>
      </Section>
    </>
  );
}
