// Dev-only middleware that serves POST /api/ai/chat from `npm run dev`, so the
// frontend can be exercised locally without a second process or `vercel dev`.
import { MAX_BODY_BYTES, createRateLimiter, handleChat } from "./geminiChat.js";

export function aiApiPlugin() {
  const limiter = createRateLimiter();

  return {
    name: "flux-ai-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/ai/chat", async (req, res) => {
        const send = (status, payload, headers = {}) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "no-store");
          for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
          res.end(JSON.stringify(payload));
        };

        if (req.method !== "POST") {
          send(405, { error: "Method not allowed." }, { Allow: "POST" });
          return;
        }

        let size = 0;
        const chunks = [];
        try {
          for await (const chunk of req) {
            size += chunk.length;
            if (size > MAX_BODY_BYTES) {
              send(413, { error: "Request payload is too large." });
              req.destroy();
              return;
            }
            chunks.push(chunk);
          }
        } catch {
          send(400, { error: "Could not read the request body." });
          return;
        }

        let body = null;
        if (size > 0) {
          try {
            body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          } catch {
            send(400, { error: "Request body must be valid JSON." });
            return;
          }
        }

        const outcome = await handleChat({
          body,
          apiKey: process.env.GEMINI_API_KEY,
          clientKey: req.socket?.remoteAddress || "local",
          limiter,
        });

        const headers = outcome.retryAfterSec ? { "Retry-After": String(outcome.retryAfterSec) } : {};
        send(outcome.status, outcome.payload, headers);
      });
    },
  };
}
