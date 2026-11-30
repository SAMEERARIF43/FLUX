// Server-only Gemini gateway.
//
// This module is the single place that knows how to talk to Gemini. It is used by
// the production Vercel function (api/ai/chat.js) and by the local dev middleware
// (server/viteApiPlugin.js). It must never be imported from browser code.

export const GEMINI_MODEL = "gemini-2.5-flash";
export const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
export const GEMINI_TIMEOUT_MS = 20_000;

export const MAX_BODY_BYTES = 6 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_GOAL_LENGTH = 300;

export const RATE_LIMIT_MAX = 20;
export const RATE_LIMIT_WINDOW_MS = 60_000;

const IMAGE_MIME = /^image\/(png|jpe?g|webp)$/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const invalid = (message) => new ApiError(400, message);
const tooLarge = (message) => new ApiError(413, message);

function requireObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw invalid(`${label} must be an object.`);
  }
  return value;
}

function numberOr(value, fallback, { min = 0 } = {}) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return parsed;
}

function readImage(payload) {
  if (payload.image === undefined || payload.image === null) return null;
  const image = requireObject(payload.image, "image");
  if (typeof image.mimeType !== "string" || !IMAGE_MIME.test(image.mimeType)) {
    throw invalid("image.mimeType must be image/png, image/jpeg or image/webp.");
  }
  if (typeof image.data !== "string" || !image.data) {
    throw invalid("image.data must be a base64 string.");
  }
  if (!BASE64.test(image.data)) {
    throw invalid("image.data must be base64 encoded.");
  }
  const bytes = Math.floor((image.data.length * 3) / 4);
  if (bytes > MAX_IMAGE_BYTES) {
    throw tooLarge("The image is larger than the 4 MB upload limit.");
  }
  return { inlineData: { mimeType: image.mimeType, data: image.data } };
}

function readGoal(payload) {
  const goal = typeof payload.goal === "string" ? payload.goal.trim() : "";
  if (!goal) throw invalid("goal is required.");
  if (goal.length > MAX_GOAL_LENGTH) {
    throw invalid(`goal must be ${MAX_GOAL_LENGTH} characters or fewer.`);
  }
  return goal;
}

const DIAGNOSIS_KEYS = [
  "crop",
  "disease",
  "severity",
  "treatmentEn",
  "treatmentUr",
  "recommendedProduct",
];

const ACTIONS = {
  diagnoseCrop: {
    buildParts: (payload) => {
      const parts = [
        {
          text:
            "You are an agricultural assistant for farmers in Khyber Pakhtunkhwa, Pakistan. " +
            "Diagnose the crop leaf in this image (or, if no image is attached, assume a wheat leaf " +
            "showing yellow-orange stripe rust pustules in streaks along the blade). " +
            'Respond with ONLY a JSON object with exactly these keys: "crop" (string), ' +
            '"disease" (string), "severity" ("Low"|"Medium"|"High"), "treatmentEn" (string), ' +
            '"treatmentUr" (string, Urdu script), "recommendedProduct" (string, a specific agri-input product).',
        },
      ];
      const image = readImage(payload);
      if (image) parts.push(image);
      return parts;
    },
    check: (result) => {
      for (const key of DIAGNOSIS_KEYS) {
        if (typeof result[key] !== "string" || !result[key].trim()) {
          throw new ApiError(502, "The AI service returned an unusable diagnosis.");
        }
      }
      return result;
    },
  },

  scanBill: {
    buildParts: (payload) => {
      const parts = [
        {
          text:
            "You are an OCR assistant for a rural agri-input shop in Pakistan. " +
            "Extract the wholesale supplier bill in this image (or, if no image is attached, assume a " +
            "receipt from 'Khyber Agri Wholesale', Peshawar listing: 4x Sona Urea (50kg) @ 4600, " +
            "6x Propiconazole Fungicide (Tilt 250ml) @ 1850, and a credit line 'Udhaar: Bilal Khan Rs. 6450' " +
            "with phone 092-300-1234567). " +
            'Respond with ONLY a JSON object with exactly these keys: "supplier" (string), ' +
            '"items" (array of {"name": string, "qty": number, "unitPrice": number}), and ' +
            '"udhaarEntry" ({"customer": string, "amountPKR": number, "phone": string} or null).',
        },
      ];
      const image = readImage(payload);
      if (image) parts.push(image);
      return parts;
    },
    check: (result) => {
      if (typeof result.supplier !== "string" || !result.supplier.trim()) {
        throw new ApiError(502, "The AI service returned an unusable bill scan.");
      }
      if (!Array.isArray(result.items) || result.items.length === 0) {
        throw new ApiError(502, "The AI service returned an unusable bill scan.");
      }
      for (const item of result.items) {
        if (!item || typeof item.name !== "string" || !item.name.trim()) {
          throw new ApiError(502, "The AI service returned an unusable bill scan.");
        }
        if (!Number.isFinite(Number(item.qty)) || Number(item.qty) <= 0) {
          throw new ApiError(502, "The AI service returned an unusable bill scan.");
        }
        if (!Number.isFinite(Number(item.unitPrice)) || Number(item.unitPrice) < 0) {
          throw new ApiError(502, "The AI service returned an unusable bill scan.");
        }
      }
      if (result.udhaarEntry !== null && result.udhaarEntry !== undefined) {
        const entry = requireObject(result.udhaarEntry, "udhaarEntry");
        if (typeof entry.customer !== "string" || !entry.customer.trim()) {
          throw new ApiError(502, "The AI service returned an unusable bill scan.");
        }
        if (!Number.isFinite(Number(entry.amountPKR)) || Number(entry.amountPKR) < 0) {
          throw new ApiError(502, "The AI service returned an unusable bill scan.");
        }
      }
      return result;
    },
  },

  generateBusinessPlan: {
    buildParts: (payload) => {
      const goal = readGoal(payload);
      const stats = requireObject(payload.liveStats ?? {}, "liveStats");
      const diseasesCount = numberOr(stats.diseasesCount, 0);
      const revenuePKR = numberOr(stats.revenuePKR, 0);
      return [
        {
          text:
            `You are a rural agri-commerce business strategist. A shopkeeper wants to expand. ` +
            `Goal: "${goal}". Live network stats: ${diseasesCount} active crop alerts, ` +
            `PKR ${revenuePKR} tracked revenue. ` +
            'Respond with ONLY a JSON object with exactly these keys: "summary" (string), ' +
            '"topOpportunity" (string), "unitEconomicsPKR" ({"initialInvestment": number, ' +
            '"projectedMonthlyRevenue": number, "estimatedMonthlyProfit": number}), and ' +
            '"plan30Days" (array of exactly 4 strings, one per week).',
        },
      ];
    },
    check: (result) => {
      if (typeof result.summary !== "string" || typeof result.topOpportunity !== "string") {
        throw new ApiError(502, "The AI service returned an unusable plan.");
      }
      const economics = requireObject(result.unitEconomicsPKR, "unitEconomicsPKR");
      for (const key of ["initialInvestment", "projectedMonthlyRevenue", "estimatedMonthlyProfit"]) {
        if (!Number.isFinite(Number(economics[key]))) {
          throw new ApiError(502, "The AI service returned an unusable plan.");
        }
      }
      if (!Array.isArray(result.plan30Days) || result.plan30Days.length !== 4) {
        throw new ApiError(502, "The AI service returned an unusable plan.");
      }
      if (result.plan30Days.some((step) => typeof step !== "string" || !step.trim())) {
        throw new ApiError(502, "The AI service returned an unusable plan.");
      }
      return result;
    },
  },
};

export const SUPPORTED_ACTIONS = Object.keys(ACTIONS);

/**
 * Sliding-window limiter. In-memory and per serverless instance, so it is a
 * best-effort abuse control, not a global quota.
 */
export function createRateLimiter({
  limit = RATE_LIMIT_MAX,
  windowMs = RATE_LIMIT_WINDOW_MS,
  now = () => Date.now(),
} = {}) {
  const hits = new Map();
  return {
    check(key) {
      const at = now();
      const cutoff = at - windowMs;
      const recent = (hits.get(key) || []).filter((stamp) => stamp > cutoff);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return {
          ok: false,
          retryAfterSec: Math.max(1, Math.ceil((recent[0] + windowMs - at) / 1000)),
        };
      }
      recent.push(at);
      hits.set(key, recent);
      if (hits.size > 5000) hits.clear();
      return { ok: true };
    },
    reset() {
      hits.clear();
    },
  };
}

export function isSameOrigin(origin, host) {
  if (!origin) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function extractJson(text) {
  const cleaned = String(text || "")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  if (!cleaned) throw new ApiError(502, "The AI service returned an empty response.");
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new ApiError(502, "The AI service returned an unusable response.");
  }
}

/**
 * Handles one chat request. Returns { status, payload, retryAfterSec? } and never
 * throws for expected failures, so transports stay thin and no stack trace leaks.
 */
export async function handleChat({
  body,
  apiKey,
  clientKey = "anonymous",
  limiter,
  fetchImpl = globalThis.fetch,
  timeoutMs = GEMINI_TIMEOUT_MS,
} = {}) {
  if (!apiKey) {
    return { status: 503, payload: { error: "The AI service is not configured." } };
  }
  if (!limiter) {
    return { status: 500, payload: { error: "The AI service is misconfigured." } };
  }

  const limited = limiter.check(clientKey);
  if (!limited.ok) {
    return {
      status: 429,
      retryAfterSec: limited.retryAfterSec,
      payload: { error: "Too many AI requests. Please wait a moment and try again." },
    };
  }

  const action = typeof body?.action === "string" ? body.action : "";
  const spec = ACTIONS[action];
  if (!spec) {
    return { status: 400, payload: { error: "Unsupported AI action." } };
  }

  let parts;
  try {
    parts = spec.buildParts(body?.payload ?? {});
  } catch (cause) {
    if (cause instanceof ApiError) return { status: cause.status, payload: { error: cause.message } };
    return { status: 400, payload: { error: "Invalid AI request." } };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetchImpl(GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
      }),
      signal: controller.signal,
    });
  } catch {
    return { status: 502, payload: { error: "The AI service is unavailable right now." } };
  } finally {
    clearTimeout(timer);
  }

  if (!response || !response.ok) {
    return { status: 502, payload: { error: "The AI service returned an error." } };
  }

  let raw;
  try {
    raw = await response.json();
  } catch {
    return { status: 502, payload: { error: "The AI service returned an unusable response." } };
  }

  const text = (raw?.candidates?.[0]?.content?.parts || [])
    .map((part) => part?.text || "")
    .join("");

  try {
    const parsed = extractJson(text);
    const result = spec.check(parsed);
    return { status: 200, payload: { result } };
  } catch (cause) {
    if (cause instanceof ApiError) return { status: cause.status, payload: { error: cause.message } };
    return { status: 502, payload: { error: "The AI service returned an unusable response." } };
  }
}
