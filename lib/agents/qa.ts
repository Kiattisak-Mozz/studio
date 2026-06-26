import { Job, Storyboard } from "../types";

export interface QAIssue {
  scene_number?: number;
  field: string;
  problem: string;
}

const THAI = /[฀-๿]/;
const REQUIRED_SECTIONS = ["SHOT", "SUBJECT", "ENVIRONMENT", "LIGHTING", "CAMERA", "COLOR", "GRADE", "MOOD", "NEGATIVE"];

/**
 * The QA department. Pure code — no LLM, no cost, never sleeps. It gates the
 * handoff BEFORE the storyboard reaches the paid image step, catching exactly
 * the failures that used to cascade: wrong scene count, drifting durations,
 * Thai leaking into English prompts, and incomplete image specs.
 */
export function qaStoryboard(job: Job, sb: Storyboard): QAIssue[] {
  const issues: QAIssue[] = [];
  const scenes = sb.scenes ?? [];

  // (a) scene count
  if (scenes.length !== job.scene_count) {
    issues.push({
      field: "scenes",
      problem: `expected ${job.scene_count} scenes, got ${scenes.length}`,
    });
  }

  // (b) total duration
  const total = scenes.reduce((s, x) => s + (Number(x.duration_sec) || 0), 0);
  if (Math.abs(total - job.video_length) > 0.5) {
    issues.push({
      field: "duration_sec",
      problem: `durations sum to ${total}s, expected ${job.video_length}s`,
    });
  }

  // per-scene checks
  for (const s of scenes) {
    const n = s.scene_number;

    if (!s.voiceover_th?.trim()) {
      issues.push({ scene_number: n, field: "voiceover_th", problem: "empty" });
    }

    const img = s.image_prompt_en ?? "";
    if (!img.trim()) {
      issues.push({ scene_number: n, field: "image_prompt_en", problem: "empty" });
    } else {
      if (THAI.test(img)) {
        issues.push({ scene_number: n, field: "image_prompt_en", problem: "contains Thai characters (must be English only)" });
      }
      const missing = REQUIRED_SECTIONS.filter((sec) => !img.includes(sec + ":"));
      if (missing.length) {
        issues.push({ scene_number: n, field: "image_prompt_en", problem: `missing sections: ${missing.join(", ")}` });
      }
    }

    if (THAI.test(s.motion_prompt_en ?? "")) {
      issues.push({ scene_number: n, field: "motion_prompt_en", problem: "contains Thai characters" });
    }
    if (THAI.test(s.runway_prompt_en ?? "")) {
      issues.push({ scene_number: n, field: "runway_prompt_en", problem: "contains Thai characters" });
    }
  }

  return issues;
}

/** True when every failing issue is about the DOP's visual fields, so re-running
 *  only the DOP (not the whole pipeline) can fix it. */
export function isVisualOnly(issues: QAIssue[]): boolean {
  return issues.length > 0 && issues.every((i) =>
    ["image_prompt_en", "motion_prompt_en", "runway_prompt_en"].includes(i.field)
  );
}

export function formatIssues(issues: QAIssue[]): string {
  return issues
    .map((i) => `${i.scene_number ? `scene ${i.scene_number} ` : ""}${i.field}: ${i.problem}`)
    .join("\n");
}
