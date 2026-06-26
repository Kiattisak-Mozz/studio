import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

const STUDIO_DIR = process.cwd();

interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

/**
 * Lenient parser for user-supplied caption JSON. Accepts any of:
 *   - a bare array            [{ word, start, end }, ...]
 *   - { wordTimestamps: [...] }
 *   - { words: [...] }
 *   - Whisper { segments: [{ words: [...] }, ...] }
 * and tolerates `text` for `word`, `start_sec`/`end_sec` for `start`/`end`.
 */
function parseWords(raw: unknown): WordTimestamp[] {
  let data = raw;
  if (typeof raw === "string") data = JSON.parse(raw);

  let arr: Record<string, unknown>[] = [];
  if (Array.isArray(data)) arr = data;
  else if (data && typeof data === "object") {
    const o = data as Record<string, unknown>;
    if (Array.isArray(o.wordTimestamps)) arr = o.wordTimestamps as Record<string, unknown>[];
    else if (Array.isArray(o.words)) arr = o.words as Record<string, unknown>[];
    else if (Array.isArray(o.segments)) {
      arr = (o.segments as Record<string, unknown>[]).flatMap(
        (s) => (Array.isArray(s.words) ? (s.words as Record<string, unknown>[]) : [])
      );
    }
  }

  return arr
    .map((w) => ({
      word: String(w.word ?? w.text ?? "").trim(),
      start: Number(w.start ?? w.start_sec ?? 0),
      end: Number(w.end ?? w.end_sec ?? 0),
    }))
    .filter((w) => w.word.length > 0 && Number.isFinite(w.start) && Number.isFinite(w.end));
}

function num(v: FormDataEntryValue | null, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) && v !== null && v !== "" ? n : fallback;
}

async function saveUpload(file: File, dir: string, name: string): Promise<string> {
  const buf = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(dir, name), buf);
  return name;
}

export async function POST(req: NextRequest) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
  }

  // ── Parse caption JSON ──────────────────────────────────────────────────
  const jsonRaw = form.get("json");
  if (!jsonRaw || typeof jsonRaw !== "string") {
    return NextResponse.json({ error: "Missing 'json' (word timestamps)" }, { status: 400 });
  }
  let wordTimestamps: WordTimestamp[];
  let jsonObj: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(jsonRaw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) jsonObj = parsed;
    wordTimestamps = parseWords(parsed);
  } catch (e) {
    return NextResponse.json(
      { error: `Invalid JSON: ${e instanceof Error ? e.message : String(e)}` },
      { status: 400 }
    );
  }
  if (wordTimestamps.length === 0) {
    return NextResponse.json(
      { error: "No usable words found. Expect [{word,start,end}] or {wordTimestamps|words|segments}." },
      { status: 400 }
    );
  }

  // ── Set up output dir ───────────────────────────────────────────────────
  const id = uuidv4().slice(0, 8);
  const baseDir = path.join(STUDIO_DIR, "public", "manual", id);
  fs.mkdirSync(baseDir, { recursive: true });

  // ── Save uploads (both optional) ────────────────────────────────────────
  const videoFile = form.get("video");
  const audioFile = form.get("audio");
  let videoPath = "";
  let audioPath = "";
  try {
    if (videoFile instanceof File && videoFile.size > 0) {
      const ext = path.extname(videoFile.name) || ".mp4";
      videoPath = `manual/${id}/${await saveUpload(videoFile, baseDir, `clip${ext}`)}`;
    }
    if (audioFile instanceof File && audioFile.size > 0) {
      const ext = path.extname(audioFile.name) || ".wav";
      audioPath = `manual/${id}/${await saveUpload(audioFile, baseDir, `audio${ext}`)}`;
    }
  } catch (e) {
    return NextResponse.json(
      { error: `Failed to save upload: ${e instanceof Error ? e.message : String(e)}` },
      { status: 500 }
    );
  }

  // ── Resolve render params (form fields override JSON, JSON overrides default) ─
  const captionStyleRaw =
    (form.get("captionStyle") as string) || (jsonObj.captionStyle as string) || "karaoke";
  const captionStyle = captionStyleRaw === "pop" ? "pop" : "karaoke";

  const lastEnd = wordTimestamps[wordTimestamps.length - 1].end;
  const durationSec = num(
    form.get("durationSec"),
    typeof jsonObj.durationSec === "number" ? (jsonObj.durationSec as number) : +(lastEnd + 0.5).toFixed(2)
  );
  const fps = num(form.get("fps"), typeof jsonObj.fps === "number" ? (jsonObj.fps as number) : 30);
  const width = num(form.get("width"), typeof jsonObj.width === "number" ? (jsonObj.width as number) : 1080);
  const height = num(form.get("height"), typeof jsonObj.height === "number" ? (jsonObj.height as number) : 1920);
  const audioStartSec = num(
    form.get("audioStartSec"),
    typeof jsonObj.audioStartSec === "number" ? (jsonObj.audioStartSec as number) : 0
  );

  const inputProps = {
    videoPath,
    audioPath,
    audioStartSec,
    durationSec,
    fps,
    width,
    height,
    captionStyle,
    wordTimestamps,
  };

  // ── Render with Remotion ────────────────────────────────────────────────
  const outputFilename = "render.mp4";
  const outputPath = path.join(baseDir, outputFilename);
  const propsPath = path.join(baseDir, "props.json");
  fs.writeFileSync(propsPath, JSON.stringify(inputProps, null, 2));

  return new Promise<NextResponse>((resolve) => {
    const args = [
      "remotion",
      "render",
      "remotion/index.ts",
      "SceneFinal",
      outputPath,
      `--props=${propsPath}`,
    ];
    const proc = spawn("npx", args, { cwd: STUDIO_DIR, shell: true });

    let stderr = "";
    proc.stderr.on("data", (d: Buffer) => { stderr += d.toString(); });
    proc.stdout.on("data", () => {});

    proc.on("close", (code: number) => {
      if (code !== 0) {
        resolve(NextResponse.json({ error: `Render failed:\n${stderr.slice(-800)}` }, { status: 500 }));
        return;
      }
      resolve(
        NextResponse.json({
          rendered_path: `/manual/${id}/${outputFilename}`,
          word_count: wordTimestamps.length,
          captionStyle,
          durationSec,
          videoPath: videoPath || null,
          audioPath: audioPath || null,
        })
      );
    });
  });
}
