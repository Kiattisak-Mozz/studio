import { NextRequest, NextResponse } from "next/server";
import { getJob, updateJob, addCost } from "@/lib/db";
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
 * Build word-level timestamps for the caption overlay.
 *
 * If a real alignment step (e.g. Whisper) has populated `scene.word_timestamps`,
 * use it verbatim. Otherwise fall back to splitting the voiceover text into words
 * and distributing them evenly across the voice [start, end] window — good enough
 * to drive a readable word-by-word caption until real alignment is wired in.
 */
function buildWordTimestamps(
  existing: WordTimestamp[] | undefined,
  text: string,
  startSec: number,
  endSec: number
): WordTimestamp[] {
  if (existing && existing.length > 0) return existing;

  const words = (text ?? "").split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const span = Math.max(0.01, endSec - startSec);
  const per = span / words.length;
  return words.map((word, i) => ({
    word,
    start: +(startSec + i * per).toFixed(3),
    end: +(startSec + (i + 1) * per).toFixed(3),
  }));
}

export async function POST(
  req: NextRequest,
  { params }: { params: { jobId: string; sceneId: string } }
) {
  const job = getJob(params.jobId);
  if (!job?.storyboard) return NextResponse.json({ error: "No storyboard" }, { status: 400 });

  const sceneIndex = parseInt(params.sceneId) - 1;
  const scene = job.storyboard.scenes[sceneIndex];
  if (!scene) return NextResponse.json({ error: "Scene not found" }, { status: 404 });

  const scenePad = String(params.sceneId).padStart(2, "0");
  // Cache-bust via a unique filename per render — a query string would break the
  // raw path shown in the copy-paste ffmpeg command and the direct download link.
  const outputFilename = `scene_${scenePad}_final_${Date.now()}.mp4`;
  const outputDir = path.join(STUDIO_DIR, "public", "jobs", params.jobId, "renders");
  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, outputFilename);

  const voice = scene.timeline?.voice?.[0];

  const audioPublicPath = scene.audio_path ? scene.audio_path.replace(/^\//, "") : "";

  const videoFilename = `scene_${scenePad}_video.mp4`;
  const videoAbsPath = path.join(STUDIO_DIR, "public", "jobs", params.jobId, "video", videoFilename);
  const videoPublicPath = fs.existsSync(videoAbsPath)
    ? `jobs/${params.jobId}/video/${videoFilename}`
    : "";

  const durationSec = scene.duration_sec ?? 5;
  // Audio plays from frame 0; Whisper word timestamps are 0-based relative to the
  // audio, so captions line up with speech without any offset. The fallback (no
  // Whisper) distributes the voiceover words across the same 0-based window.
  const fallbackEnd = voice?.end_sec ?? durationSec;
  const wordTimestamps = buildWordTimestamps(
    scene.word_timestamps,
    voice?.text ?? scene.voiceover_th,
    0,
    fallbackEnd
  );

  const inputProps = {
    videoPath: videoPublicPath,
    audioPath: audioPublicPath,
    audioStartSec: 0,
    durationSec,
    fps: 30,
    width: 1080,
    height: 1920,
    captionStyle: scene.caption_style ?? "karaoke",
    wordTimestamps,
  };

  const propsJson = JSON.stringify(inputProps);

  return new Promise<NextResponse>((resolve) => {
    const args = [
      "remotion",
      "render",
      "remotion/index.ts",
      "SceneFinal",
      outputPath,
      `--props=${propsJson}`,
    ];

    const proc = spawn("npx", args, { cwd: STUDIO_DIR, shell: true });

    let stderr = "";
    proc.stderr.on("data", (d: Buffer) => { stderr += d.toString(); });
    proc.stdout.on("data", () => {});

    proc.on("close", (code: number) => {
      if (code !== 0) {
        resolve(NextResponse.json({ error: `Render failed:\n${stderr.slice(-600)}` }, { status: 500 }));
        return;
      }

      const publicPath = `/jobs/${params.jobId}/renders/${outputFilename}`;

      addCost({
        id: uuidv4(),
        timestamp: new Date().toISOString(),
        job_id: params.jobId,
        step: "render",
        scene_number: scene.scene_number,
        service: "remotion",
        cost_usd: 0,
        description: `Render scene ${scene.scene_number}: ${outputFilename}`,
      });

      // Fresh read before write — render takes minutes, so `job` is stale and a
      // sibling scene may have saved. Only touch this scene (atomic getJob→updateJob).
      const fresh = getJob(params.jobId);
      const target = fresh?.storyboard?.scenes[sceneIndex];
      if (fresh?.storyboard && target) {
        fresh.storyboard.scenes[sceneIndex] = {
          ...target,
          rendered_path: publicPath,
          scene_status: "render_done",
        };
        updateJob(params.jobId, { storyboard: fresh.storyboard });
      }

      resolve(NextResponse.json({ rendered_path: publicPath, cost_usd: 0 }));
    });
  });
}
