// POST /api/ai/chat
//
// Vercel serverless function. The Gemini credential lives in the server-side
// GEMINI_API_KEY environment variable and never reaches the browser.
import {
  MAX_BODY_BYTES,
  createRateLimiter,
  handleChat,
  isSameOrigin,
} from "../../server/geminiChat.js";

const limiter = createRateLimiter();

function clientKey(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  if (!isSameOrigin(req.headers.origin, req.headers.host)) {
    return res.status(403).json({ error: "Cross-origin requests are not allowed." });
  }

  const declared = Number(req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return res.status(413).json({ error: "Request payload is too large." });
  }

  const outcome = await handleChat({
    body: req.body,
    apiKey: process.env.GEMINI_API_KEY,
    clientKey: clientKey(req),
    limiter,
  });

  if (outcome.retryAfterSec) {
    res.setHeader("Retry-After", String(outcome.retryAfterSec));
  }

  return res.status(outcome.status).json(outcome.payload);
}
