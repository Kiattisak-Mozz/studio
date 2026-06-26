import { v4 as uuidv4 } from "uuid";
import { Job, Scene, Storyboard } from "../types";
import { addCost } from "../db";
import { calcGptCost } from "../costs";
import { AGENT_MODEL } from "./llm";
import { runDirector } from "./director";
import { runScriptwriter } from "./scriptwriter";
import { runDOP, SceneVisual } from "./dop";
import { qaStoryboard, isVisualOnly, formatIssues, QAIssue } from "./qa";

export interface PipelineOutput {
  storyboard: Storyboard;
  qa: QAIssue[];
  costUsd: number;
  tokens: { input: number; output: number };
}

/** Log one cost line per agent so the breakdown shows the "department" that spent. */
function logAgentCost(job: Job, agent: string, input: number, output: number): number {
  const cost = calcGptCost(input, output);
  addCost({
    id: uuidv4(),
    timestamp: new Date().toISOString(),
    job_id: job.id,
    step: "storyboard",
    service: "openai_gpt",
    model: AGENT_MODEL,
    input_tokens: input,
    output_tokens: output,
    cost_usd: cost,
    description: `[${agent}] ${job.product_name}`,
  });
  return cost;
}

/**
 * Run the creative flow as a chain of role-scoped agents with a QA gate:
 *   Director (style bible) → Scriptwriter (Thai narrative) → DOP (English visuals) → QA.
 * If QA rejects only the visual fields, the DOP is re-run once with the issues as
 * feedback — the cheap text retry happens BEFORE any paid image generation.
 * The output is assembled into the existing Storyboard shape, so every downstream
 * route, type, and UI keeps working unchanged.
 */
export async function generateStoryboard(job: Job): Promise<PipelineOutput> {
  let totalIn = 0;
  let totalOut = 0;
  let cost = 0;

  // 1) Creative Director → style bible
  const director = await runDirector(job);
  totalIn += director.inputTokens;
  totalOut += director.outputTokens;
  cost += logAgentCost(job, "director", director.inputTokens, director.outputTokens);
  const bible = director.data;

  // 2) Scriptwriter → Thai narrative + scenes
  const script = await runScriptwriter(job, bible);
  totalIn += script.inputTokens;
  totalOut += script.outputTokens;
  cost += logAgentCost(job, "scriptwriter", script.inputTokens, script.outputTokens);

  // 3) DOP → English visual prompts (with one QA-driven retry)
  let dop = await runDOP(job, bible, script.data.scenes);
  totalIn += dop.inputTokens;
  totalOut += dop.outputTokens;
  cost += logAgentCost(job, "dop", dop.inputTokens, dop.outputTokens);

  let storyboard = assemble(job, bible.video_title, bible.concept, script.data, dop.data.scenes);
  let issues = qaStoryboard(job, storyboard);

  if (issues.length && isVisualOnly(issues)) {
    dop = await runDOP(job, bible, script.data.scenes, formatIssues(issues));
    totalIn += dop.inputTokens;
    totalOut += dop.outputTokens;
    cost += logAgentCost(job, "dop-retry", dop.inputTokens, dop.outputTokens);
    storyboard = assemble(job, bible.video_title, bible.concept, script.data, dop.data.scenes);
    issues = qaStoryboard(job, storyboard);
  }

  return { storyboard, qa: issues, costUsd: cost, tokens: { input: totalIn, output: totalOut } };
}

/** Merge the narrative half (scriptwriter) with the visual half (DOP) by scene_number
 *  into the canonical Storyboard shape. */
function assemble(
  job: Job,
  videoTitle: string,
  concept: string,
  script: import("./scriptwriter").ScriptPackage,
  visuals: SceneVisual[]
): Storyboard {
  const visualBy = new Map<number, SceneVisual>();
  for (const v of visuals ?? []) visualBy.set(v.scene_number, v);

  const scenes: Scene[] = (script.scenes ?? []).map((s) => {
    const v = visualBy.get(s.scene_number);
    return {
      ...s,
      image_prompt_en: v?.image_prompt_en ?? "",
      motion_prompt_en: v?.motion_prompt_en ?? "",
      runway_prompt_en: v?.runway_prompt_en ?? "",
      caption_style: "karaoke",
      scene_status: "pending",
    };
  });

  return {
    job_id: job.id,
    video_title: videoTitle,
    concept,
    platform: job.platform,
    aspect_ratio: "9:16",
    video_length_sec: job.video_length,
    presenter_mode: job.presenter_mode,
    safe_claim_notes: script.safe_claim_notes ?? [],
    risky_claims_detected: script.risky_claims_detected ?? [],
    script_th: script.script_th ?? "",
    voice_direction_th: script.voice_direction_th ?? "",
    caption_th: script.caption_th ?? "",
    hashtags: script.hashtags ?? [],
    cta_th: script.cta_th ?? "",
    scenes,
  };
}
