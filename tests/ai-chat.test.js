import assert from "node:assert/strict";
import test from "node:test";
import { createRateLimiter, handleChat } from "../server/geminiChat.js";

const API_KEY = "test-key-not-real";

function geminiReply(value) {
  return async () => ({
    ok: true,
    status: 200,
    json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] }),
  });
}

const diagnosis = {
  crop: "Wheat",
  disease: "Yellow Stripe Rust",
  severity: "High",
  treatmentEn: "Apply fungicide.",
  treatmentUr: "فنجی سائیڈ لگائیں۔",
  recommendedProduct: "Tilt 250ml",
};

const plan = {
  summary: "Plan",
  topOpportunity: "Fungicides",
  unitEconomicsPKR: {
    initialInvestment: 200000,
    projectedMonthlyRevenue: 310000,
    estimatedMonthlyProfit: 68000,
  },
  plan30Days: ["a", "b", "c", "d"],
};

const run = (body, overrides = {}) =>
  handleChat({
    body,
    apiKey: API_KEY,
    clientKey: "test",
    limiter: createRateLimiter(),
    ...overrides,
  });

test("rejects requests when the server key is missing", async () => {
  const out = await run({ action: "diagnoseCrop", payload: {} }, { apiKey: undefined });
  assert.equal(out.status, 503);
  assert.match(out.payload.error, /not configured/);
});

test("rejects unsupported actions", async () => {
  const out = await run({ action: "deleteEverything", payload: {} });
  assert.equal(out.status, 400);
});

test("rejects an empty or oversized goal", async () => {
  const empty = await run({ action: "generateBusinessPlan", payload: { goal: "   " } });
  assert.equal(empty.status, 400);
  const huge = await run({ action: "generateBusinessPlan", payload: { goal: "x".repeat(301) } });
  assert.equal(huge.status, 400);
});

test("rejects oversized images before calling Gemini", async () => {
  let called = false;
  const out = await run(
    {
      action: "scanBill",
      payload: { image: { mimeType: "image/png", data: "A".repeat(6 * 1024 * 1024) } },
    },
    {
      fetchImpl: async () => {
        called = true;
        throw new Error("should not run");
      },
    },
  );
  assert.equal(out.status, 413);
  assert.equal(called, false);
});

test("rejects non-image mime types", async () => {
  const out = await run({
    action: "diagnoseCrop",
    payload: { image: { mimeType: "text/html", data: "AAAA" } },
  });
  assert.equal(out.status, 400);
});

test("returns validated results for each action", async () => {
  const diagnosed = await run(
    { action: "diagnoseCrop", payload: {} },
    { fetchImpl: geminiReply(diagnosis) },
  );
  assert.equal(diagnosed.status, 200);
  assert.deepEqual(diagnosed.payload.result, diagnosis);

  const bill = await run(
    {
      action: "scanBill",
      payload: { image: { mimeType: "image/jpeg", data: "AAAA" } },
    },
    {
      fetchImpl: geminiReply({
        supplier: "Khyber Agri",
        items: [{ name: "Urea", qty: 4, unitPrice: 4600 }],
        udhaarEntry: null,
      }),
    },
  );
  assert.equal(bill.status, 200);

  const business = await run(
    { action: "generateBusinessPlan", payload: { goal: "Grow sales", liveStats: { diseasesCount: 4, revenuePKR: 148500 } } },
    { fetchImpl: geminiReply(plan) },
  );
  assert.equal(business.status, 200);
  assert.equal(business.payload.result.plan30Days.length, 4);
});

test("maps Gemini failures to safe errors without leaking details", async () => {
  const upstreamError = await run(
    { action: "diagnoseCrop", payload: {} },
    { fetchImpl: async () => ({ ok: false, status: 500, json: async () => ({}) }) },
  );
  assert.equal(upstreamError.status, 502);
  assert.doesNotMatch(upstreamError.payload.error, /500|stack|googleapis/i);

  const networkError = await run(
    { action: "diagnoseCrop", payload: {} },
    {
      fetchImpl: async () => {
        throw new Error("socket hang up at /secret/path");
      },
    },
  );
  assert.equal(networkError.status, 502);
  assert.doesNotMatch(networkError.payload.error, /secret|socket/i);
});

test("rejects malformed or incomplete model output", async () => {
  const notJson = await run(
    { action: "diagnoseCrop", payload: {} },
    {
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ candidates: [{ content: { parts: [{ text: "not json" }] } }] }),
      }),
    },
  );
  assert.equal(notJson.status, 502);

  const missing = await run(
    { action: "diagnoseCrop", payload: {} },
    { fetchImpl: geminiReply({ crop: "Wheat" }) },
  );
  assert.equal(missing.status, 502);

  const shortPlan = await run(
    { action: "generateBusinessPlan", payload: { goal: "Grow" } },
    { fetchImpl: geminiReply({ ...plan, plan30Days: ["a", "b"] }) },
  );
  assert.equal(shortPlan.status, 502);
});

test("rate limits repeated requests per client", async () => {
  let clock = 0;
  const limiter = createRateLimiter({ limit: 2, windowMs: 1000, now: () => clock });
  const body = { action: "diagnoseCrop", payload: {} };

  const first = await run(body, { limiter, fetchImpl: geminiReply(diagnosis) });
  const second = await run(body, { limiter, fetchImpl: geminiReply(diagnosis) });
  const third = await run(body, { limiter, fetchImpl: geminiReply(diagnosis) });

  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal(third.status, 429);
  assert.ok(third.retryAfterSec >= 1);

  clock = 1500;
  const afterWindow = await run(body, { limiter, fetchImpl: geminiReply(diagnosis) });
  assert.equal(afterWindow.status, 200);
});

test("sends the credential only in the upstream header", async () => {
  let seen;
  await run(
    { action: "diagnoseCrop", payload: {} },
    {
      fetchImpl: async (url, options) => {
        seen = { url, options };
        return {
          ok: true,
          status: 200,
          json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(diagnosis) }] } }] }),
        };
      },
    },
  );
  assert.match(seen.url, /^https:\/\/generativelanguage\.googleapis\.com\//);
  assert.equal(seen.options.headers["x-goog-api-key"], API_KEY);
  assert.doesNotMatch(seen.options.body, new RegExp(API_KEY));
});
