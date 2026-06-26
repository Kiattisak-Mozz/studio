import { NextRequest, NextResponse } from "next/server";
import OpenAI, { toFile } from "openai";
import { getJob, updateJob, addCost } from "@/lib/db";
import { calcGptImageCost, calcGeminiImageCost } from "@/lib/costs";
import { friendlyOpenAIError } from "@/lib/openai-error";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import path from "path";

// Switch back to "openai" to re-enable gpt-image-1 — the call sites below are
// kept side by side so flipping this one constant is the only change needed.
const IMAGE_PROVIDER: "gemini" | "openai" = "gemini";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const IMAGE_MODEL = "gpt-image-1";
const IMAGE_QUALITY = "high"; // "high" | "medium" | "low"
const IMAGE_SIZE = "1024x1536"; // portrait, closest to 9:16

const GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image";

type Uploadable = Awaited<ReturnType<typeof toFile>>;

/**
 * Load a reference image as an Uploadable for gpt-image-1. Accepts a remote
 * http(s) URL or a local public path (e.g. "/jobs/.../images/x.png"). Returns
 * null on any failure so generation can fall back to text-only.
 */
async function loadReference(url: string, name: string): Promise<Uploadable | null> {
  try {
    if (/^https?:\/\//i.test(url)) {
      const r = await fetch(url);
      if (!r.ok) return null;
      const buf = Buffer.from(await r.arrayBuffer());
      const type = r.headers.get("content-type") || "image/png";
      return await toFile(buf, name, { type });
    }
    if (url.startsWith("/")) {
      const p = path.join(process.cwd(), "public", url.replace(/^\//, ""));
      if (!fs.existsSync(p)) return null;
      return await toFile(fs.readFileSync(p), name, { type: "image/png" });
    }
  } catch {
    return null;
  }
  return null;
}

interface InlineImage {
  mimeType: string;
  data: string; // base64
}

/** Same reference-loading contract as loadReference(), but returns raw base64 +
 *  mime type for Gemini's inlineData parts instead of an OpenAI Uploadable. */
async function loadReferenceBase64(url: string): Promise<InlineImage | null> {
  try {
    if (/^https?:\/\//i.test(url)) {
      const r = await fetch(url);
      if (!r.ok) return null;
      const buf = Buffer.from(await r.arrayBuffer());
      const mimeType = r.headers.get("content-type") || "image/png";
      return { mimeType, data: buf.toString("base64") };
    }
    if (url.startsWith("/")) {
      const p = path.join(process.cwd(), "public", url.replace(/^\//, ""));
      if (!fs.existsSync(p)) return null;
      return { mimeType: "image/png", data: fs.readFileSync(p).toString("base64") };
    }
  } catch {
    return null;
  }
  return null;
}

/** Call gemini-2.5-flash-image with the prompt and reference image(s), return
 *  the generated image as base64 + its mime type. */
async function runGeminiImageEdit(
  prompt: string,
  refs: InlineImage[]
): Promise<{ b64: string; mimeType: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              ...refs.map((r) => ({ inlineData: { mimeType: r.mimeType, data: r.data } })),
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["IMAGE"],
          imageConfig: { aspectRatio: "9:16" },
        },
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini image error: ${errText}`);
  }

  const data = await response.json();
  const parts: { inlineData?: { mimeType: string; data: string } }[] =
    data?.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find((p) => p.inlineData?.data);
  if (!imagePart?.inlineData) throw new Error("No image data returned from Gemini");

  return { b64: imagePart.inlineData.data, mimeType: imagePart.inlineData.mimeType };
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

  try {
    const prompt = scene.image_prompt_en;
    if (!prompt) return NextResponse.json({ error: "No image_prompt_en for this scene" }, { status: 400 });

    // ── Reference = the REAL product packaging only ──
    // We reference the product so its package/label stays faithful. We do NOT
    // reference any presenter photo (person/animal) — presenters are generated as
    // ORIGINAL fictional characters to avoid copyright / likeness risk.
    // If the product URL is set but can't be loaded, FAIL before any paid call.
    const openaiRefs: Uploadable[] = [];
    const geminiRefs: InlineImage[] = [];
    if (job.product_image_url) {
      const notLoadedError = {
        error:
          "โหลดรูปสินค้า (product_image_url) ไม่ได้ — URL อาจหมดอายุหรือเข้าไม่ได้ " +
          "(ลิงก์ Discord หมดอายุ ~24 ชม.). อัปเดตเป็น URL ที่เปิดได้ หรืออัปโหลดรูปก่อน " +
          "แล้วลองใหม่ — ยังไม่ได้สร้างรูปและไม่ได้คิดเครดิต",
      };
      if (IMAGE_PROVIDER === "gemini") {
        const f = await loadReferenceBase64(job.product_image_url);
        if (!f) return NextResponse.json(notLoadedError, { status: 422 });
        geminiRefs.push(f);
      } else {
        const f = await loadReference(job.product_image_url, "product.png");
        if (!f) return NextResponse.json(notLoadedError, { status: 422 });
        openaiRefs.push(f);
      }
    }
    const refCount = IMAGE_PROVIDER === "gemini" ? geminiRefs.length : openaiRefs.length;

    const editPrompt =
      "The provided reference image is the EXACT, real product packaging — copy it pixel-faithfully, " +
      "do not redesign, restyle, or reinterpret any part of it. Keep the package shape, every color " +
      "block, the logo, all icons/badges and their exact positions, the net-weight text, and every " +
      "line of printed label text EXACTLY as in the reference, unchanged and legible — do NOT " +
      "translate, reword, resize, move, garble, or invent any text or graphic that is not in the " +
      "reference. Any human or animal presenter must be an ORIGINAL, fictional character — do NOT " +
      "reproduce any real, identifiable person or a specific real animal. Render the whole image as " +
      "a REAL photograph (candid smartphone/DSLR, natural light, true-to-life skin and texture, " +
      "subtle grain) — NOT a glossy 3D render, illustration, or AI-looking image. " +
      `Compose this scene: ${prompt}`;

    // ── Generate: edit (with the product reference) keeps the real package; else text-only ──
    let b64: string | undefined;
    let mimeType = "image/png";
    let serviceName: "gemini_image" | "openai_image";
    let modelName: string;
    let costUsd: number;

    if (IMAGE_PROVIDER === "gemini") {
      const result = await runGeminiImageEdit(refCount > 0 ? editPrompt : prompt, geminiRefs);
      b64 = result.b64;
      mimeType = result.mimeType;
      serviceName = "gemini_image";
      modelName = GEMINI_IMAGE_MODEL;
      costUsd = calcGeminiImageCost();
    } else {
      if (refCount > 0) {
        const response = await openai.images.edit({
          model: IMAGE_MODEL,
          image: openaiRefs,
          prompt: editPrompt,
          size: IMAGE_SIZE,
          quality: IMAGE_QUALITY,
          // High fidelity keeps fine reference detail (logos, label text) faithful
          // instead of letting the model loosely reinterpret the packaging.
          input_fidelity: "high",
          n: 1,
        } as Parameters<typeof openai.images.edit>[0]);
        b64 = response.data?.[0]?.b64_json;
      } else {
        const response = await openai.images.generate({
          model: IMAGE_MODEL,
          prompt,
          size: IMAGE_SIZE,
          quality: IMAGE_QUALITY,
          n: 1,
        });
        b64 = response.data?.[0]?.b64_json;
      }
      serviceName = "openai_image";
      modelName = IMAGE_MODEL;
      costUsd = calcGptImageCost(IMAGE_QUALITY, IMAGE_SIZE, refCount);
    }

    if (!b64) return NextResponse.json({ error: "No image data returned" }, { status: 500 });

    // Save locally and serve a public path.
    const scenePad = String(params.sceneId).padStart(2, "0");
    const imageDir = path.join(process.cwd(), "public", "jobs", params.jobId, "images");
    fs.mkdirSync(imageDir, { recursive: true });
    const ext = mimeType.includes("jpeg") ? "jpg" : "png";
    const imageFilename = `scene_${scenePad}.${ext}`;
    fs.writeFileSync(path.join(imageDir, imageFilename), Buffer.from(b64, "base64"));
    // Cache-bust: the filename is stable across regenerations, so without a
    // changing query string the browser (and React's same-src diffing) would
    // keep showing the old cached image until a hard refresh.
    const imageUrl = `/jobs/${params.jobId}/images/${imageFilename}?v=${Date.now()}`;

    addCost({
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      job_id: params.jobId,
      step: "images",
      scene_number: scene.scene_number,
      service: serviceName,
      model: modelName,
      units: 1,
      unit_label: "image",
      cost_usd: costUsd,
      description: `Scene ${scene.scene_number} image: ${scene.scene_name}${refCount ? ` (+${refCount} ref)` : ""}`,
    });

    // Update ONLY this scene, on a FRESH read of the job. The `job` captured at the
    // top is stale after the slow image call — another scene may have saved meanwhile.
    // getJob→updateJob run synchronously with no await between, so this is atomic and
    // never clobbers a sibling scene's image (the concurrent-generation lost-update bug).
    const fresh = getJob(params.jobId);
    if (fresh?.storyboard?.scenes[sceneIndex]) {
      fresh.storyboard.scenes[sceneIndex] = {
        ...fresh.storyboard.scenes[sceneIndex],
        image_url: imageUrl,
        scene_status: "image_done",
      };
      updateJob(params.jobId, { storyboard: fresh.storyboard });
    }

    return NextResponse.json({ image_url: imageUrl, cost_usd: costUsd, used_references: refCount });
  } catch (err) {
    const f = friendlyOpenAIError(err);
    return NextResponse.json({ error: f.message, insufficient_credit: f.insufficientCredit }, { status: f.status });
  }
}
