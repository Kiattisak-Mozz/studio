"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import ProductFields, { ProductForm, EMPTY_PRODUCT_FORM } from "@/app/_components/ProductFields";

export default function NewJobPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<ProductForm>(EMPTY_PRODUCT_FORM);

  const update = (key: keyof ProductForm, val: string | number) => setForm((f) => ({ ...f, [key]: val }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          selling_points: form.selling_points.split("\n").map((s) => s.trim()).filter(Boolean),
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(`สร้าง Job ไม่สำเร็จ (HTTP ${res.status}) ${t.slice(0, 200)}`);
      }
      const job = await res.json();
      if (!job?.id) throw new Error("ไม่ได้รับ job id กลับมาจากเซิร์ฟเวอร์");
      router.push(`/jobs/${job.id}/storyboard`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        /failed to fetch/i.test(msg)
          ? "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — ตรวจว่า dev server (npm run dev) กำลังรันอยู่ แล้วลองใหม่"
          : msg
      );
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <div className="mb-7">
        <a href="/" className="btn btn-sm btn-ghost -ml-2 mb-3">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          งานทั้งหมด
        </a>
        <h1 className="text-2xl font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.03em" }}>งานใหม่</h1>
        <p className="text-sm mt-1" style={{ color: "var(--ink-2)" }}>
          ใส่ข้อมูลสินค้าให้ครบ ยิ่งละเอียด ทีม AI ยิ่งสร้าง Storyboard ได้ตรงเป้า
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <ProductFields form={form} update={update} />

        {error && (
          <div role="alert" className="rounded-[10px] p-3.5 text-sm flex items-start gap-2.5"
            style={{ background: "var(--danger-bg)", border: "1px solid color-mix(in oklch, var(--danger) 35%, transparent)", color: "var(--danger)" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 mt-0.5" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></svg>
            {error}
          </div>
        )}

        <div className="sticky bottom-0 pt-3 pb-1" style={{ background: "linear-gradient(to top, var(--bg) 72%, transparent)" }}>
          <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
            {loading ? (<><span className="spinner" /> กำลังสร้าง…</>) : "สร้าง Job แล้วไป Storyboard"}
          </button>
        </div>
      </form>
    </div>
  );
}
