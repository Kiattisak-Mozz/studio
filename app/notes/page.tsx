"use client";

// In-app reference notes — how the video pipeline works end to end.

const muted: React.CSSProperties = { color: "var(--ink-2)", fontSize: 13, lineHeight: 1.7 };
const code: React.CSSProperties = {
  background: "var(--sunken)", color: "var(--ink)", borderRadius: 6,
  padding: "1px 6px", fontFamily: "monospace", fontSize: 12,
};

function Step({ n, title, children, service }: { n: string; title: string; service?: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="shrink-0 w-7 h-7 rounded-full grid place-items-center text-xs font-bold"
        style={{ background: "var(--accent-bg)", color: "var(--accent)" }}>{n}</div>
      <div className="flex-1 pb-4" style={{ borderBottom: "1px solid var(--outline-subtle)" }}>
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span style={{ color: "var(--ink)", fontSize: 14, fontWeight: 600 }}>{title}</span>
          {service && <span className="badge badge-accent">{service}</span>}
        </div>
        <div style={muted}>{children}</div>
      </div>
    </div>
  );
}

export default function NotesPage() {
  const costs: [string, string, string][] = [
    ["Storyboard", "OpenAI gpt-4o ×3 agents", "~$0.02–0.05 / job"],
    ["รูปภาพ (ถ้าใช้)", "OpenAI gpt-image-1", "~$0.17 / รูป (high)"],
    ["เสียงพูด (TTS)", "Google Gemini TTS", "ฟรี (free tier)"],
    ["Word timestamps", "OpenAI Whisper", "$0.006 / นาที (~ไม่ถึงสตางค์/คลิป)"],
    ["วิดีโอ", "Runway Gen-4", "~$0.05 / วินาที"],
    ["Render", "Remotion (เครื่องเรา)", "ฟรี"],
  ];

  return (
    <div className="p-6 max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.03em" }}>Notes</h1>
        <p className="text-sm mt-1" style={muted}>สรุปวิธีทำงานของ pipeline ทำวิดีโอ — ตั้งแต่ storyboard จนถึง render</p>
      </div>

      {/* Pipeline */}
      <div className="panel p-5">
        <h2 className="text-base font-semibold mb-1" style={{ color: "var(--ink)", letterSpacing: "-0.01em" }}>Pipeline ทั้งหมด</h2>
        <p className="mb-4 mt-1" style={muted}>
          <strong style={{ color: "var(--ink)" }}>storyboard JSON</strong> คือก้อนข้อมูลหลัก (master) ก้อนเดียว
          แต่ละสเตปดึงเฉพาะส่วนของตัวเองไปใช้ แล้วเติมผลกลับเข้าก้อนเดิม
        </p>
        <div className="space-y-3">
          <Step n="1" title="สร้าง Storyboard (ทีม AI 4 แผนก)" service="gpt-4o ×3 + QA">
            Director ล็อก Style Bible → Scriptwriter เขียนบทไทย → DOP เขียน prompt ภาพ (EN) → QA ตรวจก่อนส่ง
            (จำนวน scene, duration, ภาษา prompt, ความครบถ้วน)
          </Step>
          <Step n="2" title="สร้างเสียงพูด" service="Gemini TTS">
            ดึงเฉพาะ <span style={code}>voiceover_th</span> ของแต่ละฉาก → ไฟล์เสียง <span style={code}>.wav</span>
          </Step>
          <Step n="3" title="จับเวลาแต่ละคำ" service="OpenAI Whisper">
            ฟังไฟล์เสียง → ได้เวลาเริ่ม-จบของแต่ละคำ (word-level timestamps) เก็บกลับเข้า <span style={code}>word_timestamps</span>
          </Step>
          <Step n="4" title="ตัดคำไทยให้ถูก" service="Intl.Segmenter (ICU)">
            Whisper ตัดคำไทยไม่เป๊ะ (ไม่มีเว้นวรรค) → ตัดใหม่ด้วย dictionary ไทยในตัว Node ทับ โดยคงเวลาจาก Whisper
          </Step>
          <Step n="5" title="สร้างวิดีโอพื้นหลัง" service="Runway (optional)">
            ดึง prompt วิดีโอไปสร้างคลิป หรืออัปคลิปเองก็ได้ (ไม่มีก็ได้พื้นหลังดำ)
          </Step>
          <Step n="6" title="Render">
            ดึงเฉพาะส่วนที่ renderer ใช้ (วิดีโอ + เสียง + คำ + เวลา) → ส่งเข้า component → Remotion render เป็น mp4
          </Step>
        </div>
      </div>

      {/* AI storyboard team */}
      <div className="panel p-5">
        <h2 className="text-base font-semibold mb-1" style={{ color: "var(--ink)", letterSpacing: "-0.01em" }}>ทีม AI สร้าง Storyboard (4 แผนก)</h2>
        <p className="mb-3" style={muted}>
          แทน gpt-4o call เดียว → แยกหน้าที่เป็นแผนก + มี QA คั่น เพื่อให้บทคม รูปแน่น และไม่ดริฟต์
          (โค้ดอยู่ที่ <span style={code}>lib/agents/</span>)
        </p>
        <div className="space-y-2.5">
          {[
            ["1 · Creative Director", "ล็อก Style Bible ครั้งเดียว: พาเลตสี · แสง · เลนส์ · เกรดสี → ทุก scene ใช้ชุดเดียวกัน รูปเลยเป็นเรื่องเดียวกัน ไม่ดริฟต์"],
            ["2 · Scriptwriter (ไทย)", "เขียนบทพูดไทยตามโครงเล่าเรื่องบังคับ: Hook (1-3 วิแรก หยุดนิ้ว ห้ามขึ้นชื่อสินค้า) → Problem/Solution (ขยี้ปัญหา + ขายทางออก) → CTA (บอกวิธีซื้อชัดๆ)"],
            ["3 · DOP (อังกฤษ)", "แปลงแต่ละ scene เป็น image_prompt_en โครง 9 ส่วน: SHOT · SUBJECT · ENVIRONMENT · LIGHTING · CAMERA · COLOR · GRADE · MOOD · NEGATIVE — สืบทอด Style Bible เป๊ะ"],
            ["4 · QA (โค้ด ไม่เสียเงิน)", "ตรวจก่อนถึงขั้นเสียเงิน: จำนวน scene · duration รวม · ภาษาไทยหลุดเข้า prompt EN ไหม · ครบ 9 ส่วนไหม → ถ้าไม่ผ่านสั่ง DOP ทำใหม่"],
          ].map(([name, desc]) => (
            <div key={name} className="well p-3">
              <p style={{ color: "var(--ink)", fontWeight: 600, fontSize: 13 }}>{name}</p>
              <p style={{ ...muted, fontSize: 12.5 }}>{desc}</p>
            </div>
          ))}
        </div>
        <p className="mt-3" style={{ ...muted, fontSize: 12.5 }}>
          แก้ข้อมูลสินค้าที่ปุ่ม <span style={code}>แก้ข้อมูล</span> ใน sidebar แล้วกด “สร้าง Storyboard ใหม่” → ทีมนี้ออกแบบบทใหม่จากข้อมูลล่าสุด (รีเซ็ตอนุมัติให้ตรวจใหม่)
        </p>
      </div>

      {/* Captions */}
      <div className="panel p-5">
        <h2 className="text-base font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.01em" }}>Caption (คำบรรยายคำต่อคำ)</h2>
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="well p-3">
            <p style={{ color: "var(--accent)", fontWeight: 600, fontSize: 13 }}>karaoke</p>
            <p style={muted}>ขึ้นทั้งบรรทัดล่างจอ ไฮไลต์คำที่กำลังพูด (เปลี่ยนสี + ขยาย)</p>
          </div>
          <div className="well p-3">
            <p style={{ color: "var(--accent)", fontWeight: 600, fontSize: 13 }}>pop</p>
            <p style={muted}>ขึ้นทีละคำกลางจอ มี scale-in + fade-in</p>
          </div>
        </div>
        <p className="mt-3" style={muted}>
          คำ active เป็นสี accent คำอื่นขาว + ขอบดำหนาให้อ่านได้ทุกพื้นหลัง · ปรับสี/ฟอนต์/ตำแหน่งได้ที่ <span style={code}>remotion/TextOverlay.tsx</span>
        </p>
      </div>

      {/* Aspect + manual */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="panel p-5">
          <h2 className="text-sm font-semibold" style={{ color: "var(--ink)" }}>สัดส่วน</h2>
          <p className="mt-2" style={muted}>
            รองรับ <span style={code}>9:16</span> (1080×1920 แนวตั้ง) และ <span style={code}>16:9</span> (1920×1080 แนวนอน)
            — caption วาง ~15% จากล่างตามความสูงเฟรมอัตโนมัติ
          </p>
        </div>
        <div className="panel p-5">
          <h2 className="text-sm font-semibold" style={{ color: "var(--ink)" }}>Manual Render</h2>
          <p className="mt-2" style={muted}>
            มีคลิป + เสียง + JSON (word timestamps) อยู่แล้ว → อัปเข้า <span style={code}>/manual</span> เรนเดอร์ตรงได้เลย ข้าม pipeline AI
          </p>
        </div>
      </div>

      {/* Costs */}
      <div className="panel p-5">
        <h2 className="text-base font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.01em" }}>ค่าใช้จ่ายแต่ละสเตป</h2>
        <div className="mt-3 rounded-[10px] overflow-hidden" style={{ border: "1px solid var(--outline-subtle)" }}>
          {costs.map(([step, svc, cost], i) => (
            <div key={step} className="flex items-center justify-between px-3 py-2 text-xs"
              style={{ background: i % 2 ? "var(--sunken)" : "transparent", color: "var(--ink-2)" }}>
              <span style={{ color: "var(--ink)", flex: 1 }}>{step}</span>
              <span style={{ flex: 1 }}>{svc}</span>
              <span className="tnum" style={{ flex: 1, textAlign: "right" }}>{cost}</span>
            </div>
          ))}
        </div>
        <p className="mt-2" style={{ ...muted, fontSize: 12 }}>
          Whisper ถูกที่สุด (~$0.006/นาที) ตัวแพงคือ Runway (วิดีโอ) กับ gpt-image-1 (รูป) · ยอดจริงดูได้ที่หน้า costs
        </p>
      </div>

      {/* Whisper */}
      <div className="panel p-5">
        <h2 className="text-base font-semibold" style={{ color: "var(--ink)", letterSpacing: "-0.01em" }}>Whisper รู้เวลา/ตัดคำได้ยังไง</h2>
        <ul className="mt-2 space-y-2" style={muted}>
          <li>• <strong style={{ color: "var(--ink)" }}>เวลา</strong> มาจากการจับคู่เสียงกับข้อความ (จริงจากเสียง) — แม่น</li>
          <li>• <strong style={{ color: "var(--ink)" }}>ขอบคำ</strong> Whisper เดาจาก token ของมันเอง ภาษาไทยเลยไม่เป๊ะ</li>
          <li>• เราเลยตัดคำไทยใหม่ด้วย <span style={code}>Intl.Segmenter</span> (ICU dictionary) ทับ แล้วคงเวลาจาก Whisper</li>
          <li>• ไทย/อังกฤษแยก run กัน — คำไทยไม่ติดกับอังกฤษ, อังกฤษ/ตัวเลขคงขอบเดิม</li>
        </ul>
      </div>
    </div>
  );
}
