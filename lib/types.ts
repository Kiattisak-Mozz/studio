export type JobStatus =
  | "NEW"
  | "CONTENT_GENERATING"
  | "WAITING_SCRIPT_APPROVAL"
  | "SCRIPT_REJECTED"
  | "SCRIPT_APPROVED"
  | "IMAGES_GENERATING"
  | "WAITING_IMAGE_APPROVAL"
  | "IMAGE_REJECTED"
  | "IMAGES_APPROVED"
  | "VOICE_GENERATING"
  | "VOICE_GENERATED"
  | "RENDERING"
  | "DONE"
  | "ERROR";

/** Word-level caption style for the on-screen text overlay. */
export type CaptionStyle = "karaoke" | "pop";

/** A single word with its spoken time window (seconds) — from speech alignment. */
export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

export interface SceneTimeline {
  visual: { start_sec: number; end_sec: number; action: string }[];
  voice: { start_sec: number; end_sec: number; text: string; tone: string }[];
  sfx: unknown[];
  bgm: { start_sec: number; end_sec: number; type: string; volume: number };
}

export interface Scene {
  scene_number: number;
  scene_name: string;
  scene_goal: string;
  duration_sec: number;
  time_range: string;
  voiceover_th: string;
  visual_description_th: string;
  image_prompt_en: string;
  motion_prompt_en: string;
  runway_prompt_en: string;
  timeline: SceneTimeline;
  sync: {
    target_voice_duration_sec: number;
    actual_voice_duration_sec: number | null;
    sync_strategy: string;
  };
  notes: string;
  // Caption (word-by-word overlay)
  caption_style?: CaptionStyle;
  /** Word-level timestamps from speech alignment (Whisper). When absent, the
   *  render falls back to evenly distributing voiceover_th across the voice window. */
  word_timestamps?: WordTimestamp[];
  // Asset paths (filled during generation)
  image_url?: string;
  image_local_path?: string;
  audio_path?: string;
  video_path?: string;
  rendered_path?: string;
  scene_status?: "pending" | "image_done" | "image_approved" | "image_rejected" | "voice_done" | "render_done";
}

export interface Storyboard {
  job_id: string;
  video_title: string;
  concept: string;
  platform: string;
  aspect_ratio: string;
  video_length_sec: number;
  presenter_mode: string;
  safe_claim_notes: string[];
  risky_claims_detected: string[];
  script_th: string;
  voice_direction_th: string;
  caption_th: string;
  hashtags: string[];
  cta_th: string;
  scenes: Scene[];
}

export interface CostEntry {
  id: string;
  timestamp: string;
  job_id: string;
  step: string;
  scene_number?: number;
  service: "openai_gpt" | "openai_image" | "gemini_image" | "gemini_tts" | "openai_whisper" | "runway" | "remotion";
  model?: string;
  input_tokens?: number;
  output_tokens?: number;
  units?: number;
  unit_label?: string;
  cost_usd: number;
  description: string;
}

export interface Job {
  id: string;
  created_at: string;
  updated_at: string;
  status: JobStatus;
  // Product info
  product_name: string;
  product_type: string;
  target_audience: string;
  selling_points: string[];
  product_image_url?: string;
  character_image_url?: string;
  brand_tone: string;
  video_length: number;
  scene_count: number;
  voice_style: string;
  presenter_mode: "NARRATOR_ONLY" | "CHARACTER_SPEAKING";
  platform: string;
  cta: string;
  claim_evidence: string;
  motion_mode: string;
  // Generated content
  storyboard?: Storyboard;
  storyboard_approved?: boolean;
  images_approved?: boolean;
  voice_approved?: boolean;
  // Output
  final_video_url?: string;
  error_message?: string;
}

export interface CostSummary {
  total_usd: number;
  by_step: Record<string, number>;
  entries: CostEntry[];
}
