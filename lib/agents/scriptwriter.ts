import { Job, SceneTimeline } from "../types";
import { AgentResult, runJsonAgent } from "./llm";
import { StyleBible } from "./director";

/** The narrative half of a scene — Thai script + timing. No visual prompts here. */
export interface ScriptScene {
  scene_number: number;
  scene_name: string;
  scene_goal: string;
  duration_sec: number;
  time_range: string;
  voiceover_th: string;
  visual_description_th: string;
  timeline: SceneTimeline;
  sync: {
    target_voice_duration_sec: number;
    actual_voice_duration_sec: number | null;
    sync_strategy: string;
  };
  notes: string;
}

export interface ScriptPackage {
  script_th: string;
  voice_direction_th: string;
  caption_th: string;
  hashtags: string[];
  cta_th: string;
  safe_claim_notes: string[];
  risky_claims_detected: string[];
  scenes: ScriptScene[];
}

const SYSTEM = `You are the THAI SCRIPTWRITER of a short-form product-review studio.
Your job is the NARRATIVE only: spoken Thai voiceover, scene goals, beats, and timing.
You do NOT write image prompts or English visual descriptions — another department does that.

NARRATIVE STRUCTURE (mandatory — every video MUST follow this arc, mapped onto the scenes):
1. HOOK (scene 1, the first 1-3 seconds): stop the scroll. Open with the audience's pain point or a
   curiosity question — NOT the product name, NOT "สวัสดีค่ะ". The first spoken words must make the
   target audience feel "this is about me."
2. PROBLEM → SOLUTION (the middle scenes): agitate why the problem matters, then show how THIS product
   solves it / makes life better, tying each beat to a concrete selling point. One idea per scene.
3. CTA (the final scene): one clear, specific purchase action — where and how to buy (e.g. ปักตะกร้า,
   กดลิงก์หน้าโปรไฟล์, กดตะกร้าสีเหลือง). Use the provided CTA. Make it feel natural, not pushy.
Set each scene's scene_goal to its beat: "hook" | "problem" | "solution" | "benefit" | "proof" | "cta".
Distribute the beats across exactly the requested number of scenes (1 hook, last is cta, the rest carry
problem/solution/benefit). Keep momentum — every scene must earn the next 3 seconds of attention.

RULES:
- All voiceover, captions, and CTA are in natural spoken Thai — sound like a real reviewer, not an ad.
- No exaggerated or medical/whitening/slimming/curing/guaranteed claims unless claim evidence is given;
  soften risky claims and list them in safe_claim_notes / risky_claims_detected.
- Captions are auto-generated word-by-word from the voiceover, so keep each voiceover_th short and
  readable on mobile; it must be speakable within the scene's voice window.
- The scenes array length MUST equal the requested scene count exactly.
- The sum of all duration_sec MUST equal the requested total video length exactly.
- Fill timeline (visual/voice/sfx/bgm) and sync timing for each scene.

Output ONLY a JSON object: { script_th, voice_direction_th, caption_th, hashtags[], cta_th,
safe_claim_notes[], risky_claims_detected[], scenes[] }, where each scene has:
scene_number, scene_name, scene_goal, duration_sec, time_range, voiceover_th, visual_description_th,
timeline {visual[],voice[],sfx[],bgm{}}, sync {target_voice_duration_sec, actual_voice_duration_sec, sync_strategy}, notes.
No markdown.`;

export async function runScriptwriter(
  job: Job,
  bible: StyleBible
): Promise<AgentResult<ScriptPackage>> {
  const user = `Write the Thai narrative package for this video.

PRODUCT: ${job.product_name} (${job.product_type})
TARGET AUDIENCE: ${job.target_audience}
SELLING POINTS: ${job.selling_points.join(", ")}
BRAND TONE: ${job.brand_tone}
PLATFORM: ${job.platform}
CTA: ${job.cta}
CLAIM EVIDENCE: ${job.claim_evidence || "none"}
PRESENTER MODE: ${job.presenter_mode}

LOCKED CREATIVE CONCEPT (from the director — keep the script consistent with it):
- Concept: ${bible.concept}
- Mood: ${bible.mood}
- World: ${bible.world}

HARD CONSTRAINTS:
- EXACTLY ${job.scene_count} scenes.
- Total duration EXACTLY ${job.video_length} seconds (sum of duration_sec).
- aspect ratio 9:16.

Return the JSON package now.`;

  return runJsonAgent<ScriptPackage>({ system: SYSTEM, user, temperature: 0.7 });
}
