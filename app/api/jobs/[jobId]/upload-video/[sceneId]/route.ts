import { NextRequest, NextResponse } from "next/server";
import { getJob, updateJob } from "@/lib/db";
import fs from "fs";
import path from "path";

// POST: copy video from local path OR receive binary upload
export async function POST(
  req: NextRequest,
  { params }: { params: { jobId: string; sceneId: string } }
) {
  const job = getJob(params.jobId);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const scenePad = String(params.sceneId).padStart(2, "0");
  const videoDir = path.join(process.cwd(), "public", "jobs", params.jobId, "video");
  fs.mkdirSync(videoDir, { recursive: true });
  const destFilename = `scene_${scenePad}_video.mp4`;
  const destPath = path.join(videoDir, destFilename);

  const contentType = req.headers.get("content-type") ?? "";

  // Option A: JSON body with source_path (copy local file)
  if (contentType.includes("application/json")) {
    const body = await req.json();
    const srcPath = body.source_path as string;
    if (!srcPath || !fs.existsSync(srcPath)) {
      return NextResponse.json({ error: `File not found: ${srcPath}` }, { status: 400 });
    }
    fs.copyFileSync(srcPath, destPath);
    const publicPath = `/jobs/${params.jobId}/video/${destFilename}`;
    return NextResponse.json({ video_path: publicPath });
  }

  // Option B: Binary upload (multipart/form-data or octet-stream)
  const arrayBuffer = await req.arrayBuffer();
  if (!arrayBuffer.byteLength) {
    return NextResponse.json({ error: "Empty body" }, { status: 400 });
  }
  fs.writeFileSync(destPath, Buffer.from(arrayBuffer));
  const publicPath = `/jobs/${params.jobId}/video/${destFilename}`;
  return NextResponse.json({ video_path: publicPath });
}
