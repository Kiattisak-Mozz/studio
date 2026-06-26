import { NextRequest, NextResponse } from "next/server";
import { getJob, updateJob } from "@/lib/db";
import { generateStoryboard } from "@/lib/agents/pipeline";
import { friendlyOpenAIError } from "@/lib/openai-error";

export async function POST(
  _req: NextRequest,
  { params }: { params: { jobId: string } }
) {
  const job = getJob(params.jobId);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  updateJob(params.jobId, { status: "CONTENT_GENERATING" });

  try {
    // Run the multi-agent creative flow: director → scriptwriter → DOP → QA.
    const { storyboard, qa, costUsd, tokens } = await generateStoryboard(job);

    // A fresh storyboard always needs re-approval (resets a prior approval too).
    updateJob(params.jobId, {
      storyboard,
      status: "WAITING_SCRIPT_APPROVAL",
      storyboard_approved: false,
    });

    return NextResponse.json({
      storyboard,
      qa_issues: qa,
      cost_usd: costUsd,
      tokens,
    });
  } catch (err) {
    const f = friendlyOpenAIError(err);
    updateJob(params.jobId, { status: "ERROR", error_message: f.message });
    return NextResponse.json({ error: f.message, insufficient_credit: f.insufficientCredit }, { status: f.status });
  }
}
