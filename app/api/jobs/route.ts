import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { listJobs, saveJob } from "@/lib/db";
import { Job } from "@/lib/types";

export async function GET() {
  const jobs = listJobs();
  return NextResponse.json(jobs);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const job: Job = {
    id: uuidv4(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    status: "NEW",
    product_name: body.product_name || "",
    product_type: body.product_type || "",
    target_audience: body.target_audience || "",
    selling_points: body.selling_points || [],
    product_image_url: body.product_image_url || "",
    character_image_url: body.character_image_url || "",
    brand_tone: body.brand_tone || "สดใส เป็นธรรมชาติ น่าเชื่อถือ",
    video_length: body.video_length || 30,
    scene_count: body.scene_count || 5,
    voice_style: body.voice_style || "Thai female reviewer",
    presenter_mode: body.presenter_mode || "NARRATOR_ONLY",
    platform: body.platform || "TikTok Shop",
    cta: body.cta || "กดดูรายละเอียดได้เลย",
    claim_evidence: body.claim_evidence || "",
    motion_mode: body.motion_mode || "subtle",
  };
  saveJob(job);
  return NextResponse.json(job, { status: 201 });
}
