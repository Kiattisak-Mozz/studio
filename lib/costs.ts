// Cost estimation helpers

export const COSTS = {
  // OpenAI GPT-4o (per 1M tokens)
  GPT4O_INPUT_PER_1M: 5.0,
  GPT4O_OUTPUT_PER_1M: 15.0,
  // DALL-E 3
  DALLE3_STANDARD_1024: 0.04,
  DALLE3_HD_1024: 0.08,
  // gpt-image-1 (per generated image, approx — billed on image output tokens).
  // Cost scales with OUTPUT SIZE, not just quality: portrait/landscape (more pixels)
  // costs noticeably more than square at the same quality.
  GPT_IMAGE_1: {
    "1024x1024": { low: 0.011, medium: 0.042, high: 0.167 },
    "1024x1536": { low: 0.016, medium: 0.063, high: 0.25 },
    "1536x1024": { low: 0.016, medium: 0.063, high: 0.25 },
  } as Record<string, Record<"low" | "medium" | "high", number>>,
  // images.edit() also tokenizes each reference image as input — rough per-image add-on.
  GPT_IMAGE_1_REF_INPUT: 0.03,
  // gemini-2.5-flash-image: flat $30/1M output tokens, 1290 tokens/image regardless of size.
  GEMINI_IMAGE_1: 0.039,
  // Gemini TTS (free tier for now)
  GEMINI_TTS_PER_CHAR: 0.000000,
  // OpenAI Whisper transcription (word-level alignment) — per minute of audio
  WHISPER_PER_MIN: 0.006,
  // Runway Gen-4 (approx per second of video)
  RUNWAY_GEN4_PER_SEC: 0.05,
} as const;

export function calcGptCost(inputTokens: number, outputTokens: number): number {
  return (
    (inputTokens / 1_000_000) * COSTS.GPT4O_INPUT_PER_1M +
    (outputTokens / 1_000_000) * COSTS.GPT4O_OUTPUT_PER_1M
  );
}

// Anthropic Claude pricing (USD per 1M tokens). Thinking tokens bill as output.
export const ANTHROPIC_PRICING: Record<string, { in: number; out: number }> = {
  "claude-opus-4-8": { in: 5.0, out: 25.0 },
  "claude-sonnet-4-6": { in: 3.0, out: 15.0 },
  "claude-haiku-4-5": { in: 1.0, out: 5.0 },
};

export function calcAnthropicCost(model: string, inputTokens: number, outputTokens: number): number {
  const p = ANTHROPIC_PRICING[model] ?? ANTHROPIC_PRICING["claude-sonnet-4-6"];
  return (inputTokens / 1_000_000) * p.in + (outputTokens / 1_000_000) * p.out;
}

export function calcImageCost(hd = true): number {
  return hd ? COSTS.DALLE3_HD_1024 : COSTS.DALLE3_STANDARD_1024;
}

export function calcGptImageCost(
  quality: "high" | "medium" | "low" = "high",
  size: "1024x1024" | "1024x1536" | "1536x1024" = "1024x1536",
  refImageCount = 0
): number {
  const base = COSTS.GPT_IMAGE_1[size]?.[quality] ?? COSTS.GPT_IMAGE_1["1024x1536"][quality];
  return base + refImageCount * COSTS.GPT_IMAGE_1_REF_INPUT;
}

export function calcGeminiImageCost(): number {
  return COSTS.GEMINI_IMAGE_1;
}

export function calcRunwayCost(durationSec: number): number {
  return durationSec * COSTS.RUNWAY_GEN4_PER_SEC;
}

export function calcWhisperCost(durationSec: number): number {
  return (durationSec / 60) * COSTS.WHISPER_PER_MIN;
}

export function formatUSD(amount: number): string {
  if (amount < 0.001) return "<$0.001";
  return `$${amount.toFixed(4)}`;
}

export function formatTHB(usd: number, rate = 35): string {
  return `~${(usd * rate).toFixed(2)} ฿`;
}
