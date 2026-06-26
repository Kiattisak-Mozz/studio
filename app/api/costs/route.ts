import { NextRequest, NextResponse } from "next/server";
import { getCosts, getCostsByJob } from "@/lib/db";

export async function GET(req: NextRequest) {
  const jobId = req.nextUrl.searchParams.get("jobId");
  const costs = jobId ? getCostsByJob(jobId) : getCosts();
  return NextResponse.json(costs);
}
