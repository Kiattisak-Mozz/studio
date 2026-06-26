/**
 * Map a raw OpenAI / SDK error into a clear Thai message for the UI.
 * The most important case: out of credit / quota — so the user knows to top up
 * instead of staring at a cryptic 429.
 */
export interface FriendlyError {
  message: string;
  status: number;
  /** true when the cause is billing/quota — the UI can highlight it differently. */
  insufficientCredit: boolean;
}

export function friendlyOpenAIError(err: unknown): FriendlyError {
  const e = err as {
    status?: number;
    code?: string;
    error?: { code?: string; message?: string; type?: string };
    message?: string;
  };
  const code = e?.code ?? e?.error?.code;
  const type = e?.error?.type;
  const status = e?.status ?? 500;
  const raw = e?.error?.message ?? e?.message ?? String(err);

  // Out of credit / over budget
  if (
    code === "insufficient_quota" ||
    type === "insufficient_quota" ||
    /insufficient_quota|exceeded your current quota|billing hard limit|check your plan and billing/i.test(raw)
  ) {
    return {
      insufficientCredit: true,
      status: 402,
      message:
        "เครดิต/โควต้า OpenAI ไม่พอ — บัญชีใช้เกินวงเงินที่ตั้งไว้ " +
        "ไปเติมเงินหรือปรับ usage limit ที่ platform.openai.com → Billing แล้วลองใหม่ " +
        "(ครั้งนี้ยังไม่ได้สร้างผลลัพธ์และไม่ได้คิดเงิน)",
    };
  }

  // Too many requests at once
  if (status === 429 || code === "rate_limit_exceeded") {
    return {
      insufficientCredit: false,
      status: 429,
      message: "ยิงคำสั่งถี่เกินไป (rate limit) — รอสักครู่แล้วลองใหม่ หรือสร้างทีละน้อยลง",
    };
  }

  // Bad / missing key
  if (status === 401 || code === "invalid_api_key") {
    return {
      insufficientCredit: false,
      status: 401,
      message: "API key ของ OpenAI ไม่ถูกต้องหรือหมดอายุ — ตรวจ OPENAI_API_KEY ใน .env.local",
    };
  }

  return { insufficientCredit: false, status, message: raw };
}
