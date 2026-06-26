import { NextRequest, NextResponse } from "next/server";
import { getJob, updateJob, addCost } from "@/lib/db";
import { calcWhisperCost } from "@/lib/costs";
import { WordTimestamp } from "@/lib/types";
import { refineThaiWords } from "@/lib/thai-align";
import OpenAI from "openai";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import path from "path";

/**
 * Run Whisper word-level alignment on the freshly generated audio file.
 * Returns the real per-word timestamps (0-based, relative to the audio) plus the
 * measured audio duration. Failure is non-fatal — voice generation still succeeds
 * and the renderer falls back to evenly-distributed timing.
 */
async function alignWords(
  audioFsPath: string
): Promise<{ words: WordTimestamp[]; duration: number | null }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return { words: [], duration: null };

  const openai = new OpenAI({ apiKey });
  const tr = (await openai.audio.transcriptions.create({
    file: fs.createReadStream(audioFsPath),
    model: "whisper-1",
    language: "th",
    response_format: "verbose_json",
    timestamp_granularities: ["word"],
  })) as unknown as {
    words?: { word?: string; start?: number; end?: number }[];
    duration?: number;
  };

  const words: WordTimestamp[] = (tr.words ?? [])
    .map((w) => ({
      word: String(w.word ?? "").trim(),
      start: +Number(w.start ?? 0).toFixed(3),
      end: +Number(w.end ?? 0).toFixed(3),
    }))
    .filter((w) => w.word.length > 0);

  return { words, duration: typeof tr.duration === "number" ? +tr.duration.toFixed(2) : null };
}

export async function POST(
  _req: NextRequest,
  { params }: { params: { jobId: string; sceneId: string } }
) {
  const job = getJob(params.jobId);
  if (!job?.storyboard) return NextResponse.json({ error: "No storyboard" }, { status: 400 });

  const sceneIndex = parseInt(params.sceneId) - 1;
  const scene = job.storyboard.scenes[sceneIndex];
  if (!scene) return NextResponse.json({ error: "Scene not found" }, { status: 404 });

  const voiceText = scene.voiceover_th;
  if (!voiceText) return NextResponse.json({ error: "No voiceover_th" }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "GEMINI_API_KEY not set" }, { status: 500 });

  try {
    // Call Gemini TTS API
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: voiceText }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: "Aoede" },
              },
            },
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json({ error: `Gemini TTS error: ${errText}` }, { status: 500 });
    }

    const data = await response.json();
    const audioBase64 = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audioBase64) {
      return NextResponse.json({ error: "No audio data returned from Gemini" }, { status: 500 });
    }

    // Save audio file
    const audioDir = path.join(process.cwd(), "public", "jobs", params.jobId, "voice");
    fs.mkdirSync(audioDir, { recursive: true });
    // Cache-bust via a unique filename per generation — a query string would break
    // the raw path when Remotion's staticFile() resolves audio_path during render.
    const audioFilename = `scene_${String(params.sceneId).padStart(2, "0")}_voice_${Date.now()}.wav`;
    const audioPath = path.join(audioDir, audioFilename);
    fs.writeFileSync(audioPath, Buffer.from(audioBase64, "base64"));

    const publicPath = `/jobs/${params.jobId}/voice/${audioFilename}`;

    addCost({
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      job_id: params.jobId,
      step: "voice",
      scene_number: scene.scene_number,
      service: "gemini_tts",
      model: "gemini-2.5-flash-tts",
      units: voiceText.length,
      unit_label: "chars",
      cost_usd: 0,
      description: `Scene ${scene.scene_number} voice: ${voiceText.slice(0, 40)}...`,
    });

    // ── Whisper alignment — real word-level timestamps for the caption overlay ──
    let wordTimestamps: WordTimestamp[] = [];
    let audioDuration: number | null = null;
    try {
      const aligned = await alignWords(audioPath);
      // Re-segment Whisper's tokens onto real Thai/English word boundaries.
      wordTimestamps = refineThaiWords(aligned.words);
      audioDuration = aligned.duration;
      if (audioDuration != null) {
        addCost({
          id: uuidv4(),
          timestamp: new Date().toISOString(),
          job_id: params.jobId,
          step: "voice_align",
          scene_number: scene.scene_number,
          service: "openai_whisper",
          model: "whisper-1",
          units: audioDuration,
          unit_label: "sec",
          cost_usd: calcWhisperCost(audioDuration),
          description: `Scene ${scene.scene_number} align: ${wordTimestamps.length} words`,
        });
      }
    } catch (err) {
      console.warn(`[whisper] scene ${params.sceneId} alignment failed:`, err);
    }

    // Update ONLY this scene on a FRESH read (the `job` above is stale after the
    // slow TTS + Whisper calls — another scene may have saved meanwhile). Atomic:
    // getJob→updateJob run with no await between, so siblings are never clobbered.
    const fresh = getJob(params.jobId);
    const target = fresh?.storyboard?.scenes[sceneIndex];
    if (fresh?.storyboard && target) {
      fresh.storyboard.scenes[sceneIndex] = {
        ...target,
        audio_path: publicPath,
        scene_status: "voice_done",
        ...(wordTimestamps.length > 0 ? { word_timestamps: wordTimestamps } : {}),
        sync: {
          ...target.sync,
          actual_voice_duration_sec: audioDuration,
        },
      };
      updateJob(params.jobId, { storyboard: fresh.storyboard });
    }

    return NextResponse.json({
      audio_path: publicPath,
      word_count: wordTimestamps.length,
      duration_sec: audioDuration,
      cost_usd: audioDuration != null ? calcWhisperCost(audioDuration) : 0,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
