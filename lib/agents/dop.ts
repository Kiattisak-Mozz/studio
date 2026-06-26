import { Job } from "../types";
import { AgentResult, runJsonAgent } from "./llm";
import { StyleBible } from "./director";
import { ScriptScene } from "./scriptwriter";

/** The visual half of a scene — English prompts only. */
export interface SceneVisual {
  scene_number: number;
  image_prompt_en: string;
  motion_prompt_en: string;
  runway_prompt_en: string;
}

const SYSTEM = `You are the DIRECTOR OF PHOTOGRAPHY (DOP) of a Thai product-review studio.
You translate each scene's narrative goal into a precise English image prompt that an image model
can execute WITHOUT guessing. You never write Thai. You never invent the look — you INHERIT it from
the style bible and reuse its descriptors WORD FOR WORD so every scene looks like one video.

PHOTOREALISM (mandatory on EVERY prompt): the image must look like a REAL photograph made for Thai
social commerce — candid smartphone or DSLR photography, natural available light, true-to-life
textures (real skin with pores and fine lines, fabric weave, surface grain, slight sensor noise),
and believable everyday imperfection. It must NOT look like a 3D render, illustration, stock photo,
or "AI image". Bake realism cues into SHOT/CAMERA/GRADE (e.g. "candid iPhone photo, 35mm, natural
window light, subtle film grain, true colors").

PHYSICAL PLAUSIBILITY (mandatory on EVERY prompt): every object in the frame must obey real-world
physics and have a stated point of contact — held by a hand, gripped in a mouth/paw, leaning against
a wall or furniture, or lying flat on a surface with a visible contact shadow. NEVER leave a prop
(a toy, a cat teaser wand/fishing-rod toy, a stick, a bottle, etc.) standing upright, floating, or
hovering on its own with nothing touching or supporting it. If the scene shows a presenter (person
or animal) interacting with or playing with a prop, the prompt MUST name who/what is holding or
touching that prop and how (e.g. "the cat's paw pins the wand's feather end to the floor" or "the
presenter's hand holds the wand handle, the string trailing down to the floor").

Each image_prompt_en MUST be ONE flowing English paragraph containing ALL of these labeled sections,
in this exact order:
  SHOT: framing + shot type for a vertical 9:16 mobile frame.
  SUBJECT: the product and (if a presenter is used) the character. State exact placement/pose and which
           part of the REAL product/label is featured. The product packaging is the real reference
           product, unchanged, with its printed label legible and correct. Any presenter (person or
           animal) must be an ORIGINAL fictional character — never a real, identifiable person or a
           specific real animal, and NEVER copied from any person/animal/mascot artwork printed on the
           product's own packaging or label — kept consistent via the style bible's character sheet.
           A presenter animal must read as a real, living animal photographed candidly: natural fur
           texture and growth direction, true anatomy and proportions, natural eye reflections and
           imperfect fur flyaways — not a smooth/symmetric mascot or plush-toy look.
  ENVIRONMENT: setting, surface, props, background depth.
  LIGHTING: (copy verbatim from the style bible).
  CAMERA: angle, lens (copy lens verbatim from the style bible), depth of field.
  COLOR: (copy palette verbatim from the style bible).
  GRADE: (copy color_grade verbatim from the style bible).
  MOOD: the feeling of this specific scene.
  NEGATIVE: always "no caption or subtitle text, no watermark, no UI, no extra or duplicate products,
            no distorted or warped packaging, no garbled or misspelled label text, no extra logos,
            no extra fingers or limbs, no deformed hands, no real identifiable person,
            no copying the person/animal/mascot artwork printed on the product's own packaging,
            no plastic or waxy skin or fur, no over-smoothing, no airbrushed look, no hyper-saturation,
            no 3D render, no CGI, no illustration, cartoon, or mascot look, no surreal or over-perfect
            lighting, no uncanny faces, no obvious AI look, no floating or self-standing props, no
            objects defying gravity, no toy or prop with nothing touching or supporting it". Do NOT
            forbid the product's own printed label — it must stay legible and correct.

The LIGHTING, CAMERA lens, COLOR, and GRADE text MUST be byte-identical across every scene.
motion_prompt_en and runway_prompt_en are also English only, no overlay/caption text; runway_prompt_en
includes only subject, action, camera, motion, lighting, props, and restrictions.

Output ONLY JSON: { "scenes": [ { scene_number, image_prompt_en, motion_prompt_en, runway_prompt_en } ] }.
No Thai characters anywhere. No markdown.`;

export async function runDOP(
  job: Job,
  bible: StyleBible,
  scenes: ScriptScene[],
  feedback?: string
): Promise<AgentResult<{ scenes: SceneVisual[] }>> {
  const sceneBriefs = scenes
    .map(
      (s) =>
        `- Scene ${s.scene_number} "${s.scene_name}" — goal: ${s.scene_goal}; on-screen idea (TH, for your reference only): ${s.visual_description_th}`
    )
    .join("\n");

  const user = `Write the English visual prompts for every scene.

STYLE BIBLE (reuse these descriptors VERBATIM in every scene):
- palette (COLOR): ${bible.palette}
- lighting (LIGHTING): ${bible.lighting}
- color_grade (GRADE): ${bible.color_grade}
- lens (CAMERA lens): ${bible.lens}
- world: ${bible.world}
- character_sheet: ${bible.character_sheet || "none"}

PRODUCT: ${job.product_name} (${job.product_type})
PRESENTER MODE: ${job.presenter_mode}
PRODUCT IMAGE REFERENCE: ${job.product_image_url || "not provided"}
CHARACTER IMAGE REFERENCE: ${job.character_image_url || "not provided"}

SCENES (${scenes.length} total — return EXACTLY this many, matching scene_number):
${sceneBriefs}
${feedback ? `\nQA REJECTED the previous attempt — FIX these issues:\n${feedback}` : ""}

Return the JSON now.`;

  return runJsonAgent<{ scenes: SceneVisual[] }>({
    system: SYSTEM,
    user,
    temperature: 0.4, // precise, low variance — this is a spec, not a brainstorm
  });
}
