import OpenAI from "openai";

/** Shared model for every creative agent. Kept as gpt-4o to match cost helpers. */
export const AGENT_MODEL = "gpt-4o";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface AgentResult<T> {
  data: T;
  inputTokens: number;
  outputTokens: number;
}

/** Strip accidental ```json fences before parsing, so one stray fence never
 *  cascades into a failed JSON.parse for the whole pipeline. */
function safeParse<T>(raw: string): T {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  return JSON.parse(cleaned) as T;
}

/**
 * Run one role-scoped agent that must return a single JSON object.
 * Each agent in the pipeline is just a focused call with its own prompt and
 * temperature — the "department" boundary lives in the prompt, not the plumbing.
 */
export async function runJsonAgent<T>(opts: {
  system: string;
  user: string;
  temperature?: number;
  model?: string;
  maxTokens?: number;
}): Promise<AgentResult<T>> {
  const completion = await openai.chat.completions.create({
    model: opts.model ?? AGENT_MODEL,
    temperature: opts.temperature ?? 0.7,
    max_tokens: opts.maxTokens ?? 8192,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
  });

  const choice = completion.choices[0];
  const usage = completion.usage!;
  const raw = choice.message.content ?? "{}";

  // The response got cut off before the JSON closed — JSON.parse would only
  // surface a cryptic "Unterminated string" error, so fail with a clear cause.
  if (choice.finish_reason === "length") {
    throw new Error(
      "คำตอบจาก AI ถูกตัดกลางคันเพราะยาวเกิน token limit — ลองลดจำนวนซีนหรือความยาววิดีโอ แล้วสร้างใหม่อีกครั้ง"
    );
  }

  let data: T;
  try {
    data = safeParse<T>(raw);
  } catch {
    throw new Error(
      "AI ตอบกลับมาไม่เป็น JSON ที่สมบูรณ์ — มักเกิดจากคำตอบยาวเกินไป ลองลดจำนวนซีนหรือกดสร้างใหม่อีกครั้ง"
    );
  }

  return {
    data,
    inputTokens: usage.prompt_tokens,
    outputTokens: usage.completion_tokens,
  };
}
