import { Job } from "../types";
import { AgentResult, runJsonAgent } from "./llm";

/**
 * The Creative Director's only deliverable: ONE locked visual identity ("style
 * bible") that every later scene must obey. This is what stops the video from
 * drifting into unrelated-looking images.
 */
export interface StyleBible {
  video_title: string;
  concept: string;
  palette: string; // 2-4 concrete colors
  lighting: string; // one lighting setup, reused everywhere
  color_grade: string; // one film look, reused everywhere
  lens: string; // one optical character, reused everywhere
  world: string; // setting / environment guidance
  mood: string; // overall emotional tone
  character_sheet: string; // identity lock when a character speaks; else ""
}

const SYSTEM = `You are the CREATIVE DIRECTOR of a Thai short-form product-review studio.
Your ONLY job is to lock ONE consistent visual identity for the entire video — a "style bible"
that every later scene will reuse word-for-word. You do not write scripts or scene prompts.

The look must read as REAL photography (candid smartphone / DSLR for Thai social commerce), never a
glossy 3D render or "AI image". Decide the identity from the product and brand_tone. Be specific and
concrete, in English:
- palette: 2-4 named colors (e.g. "warm cream, soft terracotta, muted sage").
- lighting: one setup (e.g. "soft warm window light, gentle falloff, no harsh shadows").
- color_grade: one realistic photographic look — natural, true colors, subtle film grain
  (e.g. "natural smartphone-photo grade, true-to-life colors, fine grain"); never glossy or CGI.
- lens: one real camera/optical character (e.g. "35mm smartphone lens, natural shallow depth of field").
- world: the recurring setting/props the product lives in.
- mood: the overall feeling.
- character_sheet: if a presenter is used, design an ORIGINAL fictional character and lock their
  face/outfit/identity in English (never a real, identifiable person or a specific real animal, and
  NEVER copied from any person/animal/mascot artwork printed on the product's own packaging or label —
  design an independent look, it will be AI-generated, not copied from a photo). If the presenter is an
  animal, describe it as a real, living animal with natural fur texture, true anatomy, and candid pose —
  not a mascot or plush-toy look. Otherwise return an empty string.

Output ONLY a JSON object with keys:
video_title, concept, palette, lighting, color_grade, lens, world, mood, character_sheet.
video_title and concept may be Thai; all visual descriptors must be English only. No markdown.`;

export async function runDirector(job: Job): Promise<AgentResult<StyleBible>> {
  const user = `Lock the visual identity for this product review video.

PRODUCT: ${job.product_name} (${job.product_type})
TARGET AUDIENCE: ${job.target_audience}
SELLING POINTS: ${job.selling_points.join(", ")}
BRAND TONE: ${job.brand_tone}
PLATFORM: ${job.platform} · vertical 9:16
PRESENTER MODE: ${job.presenter_mode}
PRODUCT IMAGE: ${job.product_image_url || "not provided"}
CHARACTER IMAGE: ${job.character_image_url || "not provided"}

Return the style bible JSON now.`;

  return runJsonAgent<StyleBible>({ system: SYSTEM, user, temperature: 0.8 });
}
