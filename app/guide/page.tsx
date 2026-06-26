"use client";

// คู่มือการใช้งาน (manual workflow) — ไล่ทีละสเตปสำหรับ "ทำมือก่อน automate"

const muted: React.CSSProperties = { color: "var(--ink-2)", fontSize: 13, lineHeight: 1.7 };
const codeInline: React.CSSProperties = {
  background: "var(--sunken)", color: "var(--ink)", borderRadius: 6,
  padding: "1px 6px", fontFamily: "monospace", fontSize: 12,
};
const preBox: React.CSSProperties = {
  background: "var(--sunken)", color: "var(--ink-2)", borderRadius: 8,
  padding: "12px 14px", fontFamily: "monospace", fontSize: 12, lineHeight: 1.6,
  overflowX: "auto", border: "1px solid var(--outline-subtle)", margin: "10px 0 0",
};

type Status = "ready" | "manual" | "soon";
function StatusBadge({ status }: { status: Status }) {
  const map: Record<Status, { label: string; cls: string }> = {
    ready: { label: "พร้อมใช้", cls: "badge-accent" },
    manual: { label: "ทำมือไปก่อน", cls: "badge-neutral" },
    soon: { label: "จะ automate ทีหลัง", cls: "badge-info" },
  };
  const s = map[status];
  return <span className={`badge ${s.cls} shrink-0`}>{s.label}</span>;
}

function GuideStep({
  n, title, status, children, href, hrefLabel, last,
}: {
  n: number; title: string; status: Status; children: React.ReactNode;
  href?: string; hrefLabel?: string; last?: boolean;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center shrink-0">
        <div className="w-8 h-8 rounded-full grid place-items-center text-sm font-bold"
          style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>{n}</div>
        {!last && <div className="flex-1 w-px my-1" style={{ background: "var(--outline-subtle)", minHeight: 20 }} />}
      </div>
      <div className="flex-1 pb-6">
        <div className="panel p-5">
          <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
            <h3 style={{ color: "var(--ink)", fontSize: 15, fontWeight: 600 }}>{title}</h3>
            <StatusBadge status={status} />
          </div>
          <div style={muted}>{children}</div>
          {href && <a href={href} className="btn btn-primary btn-sm mt-3">{hrefLabel} →</a>}
        </div>
      </div>
    </div>
  );
}

export default function GuidePage() {
  return (
    <div className="p-6 max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.03em" }}>คู่มือการใช้งาน</h1>
        <p className="text-sm mt-1" style={muted}>
          ไล่ทีละขั้นแบบ <strong style={{ color: "var(--ink)" }}>ทำมือก่อน</strong> เพื่อ test ให้เห็นว่าแต่ละสเตปได้ JSON อะไร แล้วเอาไปทำอะไรต่อ
          — สเตปไหนยังไม่พร้อมจะเขียนบอกไว้ เดี๋ยวค่อยต่อ automate
        </p>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        <StatusBadge status="ready" />
        <StatusBadge status="manual" />
        <StatusBadge status="soon" />
      </div>

      <GuideStep n={1} title="สร้าง Storyboard" status="ready" href="/jobs/new" hrefLabel="ไปสร้าง Job ใหม่">
        กรอกข้อมูลสินค้า (ชื่อ, จุดขาย, แพลตฟอร์ม, จำนวนฉาก ฯลฯ) แล้วระบบจะสร้าง <strong style={{ color: "var(--ink)" }}>storyboard JSON</strong> — ก้อนข้อมูลหลัก (master) ที่ทุกสเตปต่อจากนี้จะดึงไปใช้
        <div style={preBox}>{`{
  "video_title": "...",
  "scenes": [
    {
      "scene_number": 1,
      "voiceover_th": "ในเมืองที่ทุกคนมองหา...",  // ← ใช้ทำเสียง
      "caption_style": "karaoke",                  // ← karaoke / pop
      "timeline": { "voice": [{ "start_sec": 0.3, "end_sec": 4.6 }] },
      ...
    }
  ]
}`}</div>
      </GuideStep>

      <GuideStep n={2} title="ดู Storyboard + ก๊อป JSON" status="ready" href="/" hrefLabel="ดู Jobs ทั้งหมด">
        เปิดหน้า storyboard ของ job นั้น จะเห็นแต่ละฉาก: บทพูด (<span style={codeInline}>voiceover_th</span>), caption style, ระยะเวลา
        <br />ตรงนี้คือจุดที่ <strong style={{ color: "var(--ink)" }}>เห็น JSON เต็ม</strong> ว่าหน้าตาเป็นยังไง ก่อนส่งต่อสเตปถัดไป
      </GuideStep>

      <GuideStep n={3} title="ทำเสียงพูด (TTS)" status="manual">
        เอา <span style={codeInline}>voiceover_th</span> ของแต่ละฉากไปสร้างเสียง แล้วเซฟเป็นไฟล์ <span style={codeInline}>.wav</span> / <span style={codeInline}>.mp3</span>
        <ul className="mt-2 space-y-1">
          <li>• <strong style={{ color: "var(--ink)" }}>ทำมือตอนนี้:</strong> ก๊อปบทพูดไปเข้า TTS ที่ใช้อยู่ (Gemini / ElevenLabs / อื่นๆ) แล้วโหลดไฟล์เสียงมาเก็บไว้</li>
          <li>• <strong style={{ color: "var(--ink)" }}>อนาคต:</strong> มีหน้า Voice กดสร้างอัตโนมัติด้วย Gemini TTS</li>
        </ul>
        <p className="mt-2" style={{ fontSize: 12, color: "var(--ink-3)" }}>ได้ออกมา: ไฟล์เสียง 1 ไฟล์ต่อฉาก</p>
      </GuideStep>

      <GuideStep n={4} title="จับเวลาแต่ละคำ (word timestamps)" status="manual">
        เอาไฟล์เสียงเข้า <strong style={{ color: "var(--ink)" }}>Whisper</strong> เพื่อให้ได้เวลาเริ่ม-จบของแต่ละคำ → เป็น JSON ที่ caption ใช้ sync
        <div style={preBox}>{`[
  { "word": "ใน",    "start": 0.0, "end": 0.3 },
  { "word": "เมือง", "start": 0.3, "end": 0.7 },
  { "word": "ทุกคน", "start": 0.9, "end": 1.4 }
]`}</div>
        <ul className="mt-2 space-y-1">
          <li>• <strong style={{ color: "var(--ink)" }}>ทำมือตอนนี้:</strong> ส่งเสียงเข้า OpenAI Whisper (word-level) แล้วก๊อป JSON มาใช้</li>
          <li>• <strong style={{ color: "var(--ink)" }}>อนาคต:</strong> หน้า Voice จะรัน Whisper + ตัดคำไทยให้อัตโนมัติ</li>
        </ul>
      </GuideStep>

      <GuideStep n={5} title="Render ด้วย Remotion (จุด test หลัก)" status="ready" href="/manual" hrefLabel="ไปหน้า Manual Render" last>
        เอา 3 อย่างมารวมกันแล้วเรนเดอร์เป็นวิดีโอ — นี่คือหน้าที่ใช้ <strong style={{ color: "var(--ink)" }}>test มือ</strong> ได้เลย:
        <ul className="mt-2 space-y-1">
          <li>1. อัป <strong style={{ color: "var(--ink)" }}>คลิปวิดีโอ</strong> (ไม่มีก็ได้พื้นหลังดำ)</li>
          <li>2. อัป <strong style={{ color: "var(--ink)" }}>ไฟล์เสียง</strong> จากสเตป 3</li>
          <li>3. วาง <strong style={{ color: "var(--ink)" }}>JSON word timestamps</strong> จากสเตป 4</li>
          <li>4. เลือกสัดส่วน (9:16 / 16:9) + สไตล์ (karaoke / pop) → กด Render</li>
        </ul>
        <p className="mt-2" style={{ fontSize: 12, color: "var(--ink-3)" }}>ได้ออกมา: ไฟล์ <span style={codeInline}>.mp4</span> พร้อม caption คำต่อคำ + ปุ่มดาวน์โหลด</p>
      </GuideStep>

      <div className="rounded-[10px] p-4 text-sm" style={{ background: "var(--accent-bg)", color: "var(--ink-2)" }}>
        <strong style={{ color: "var(--accent)" }}>แนวทาง:</strong> ทำสเตป 1–5 ด้วยมือก่อนให้ครบ 1 รอบ เห็นว่าได้ JSON/ไฟล์อะไรในแต่ละจุด
        แล้วค่อยทยอยต่อ automate ทีละสเตป (Voice → Whisper → ต่อ render เข้ากับ job) โดยฟอร์แมต JSON ใช้ตัวเดิมตลอด
      </div>
    </div>
  );
}
