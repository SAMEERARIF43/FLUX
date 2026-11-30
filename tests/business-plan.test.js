import assert from "node:assert/strict";
import test from "node:test";
import {
  createFallbackBusinessPlan,
  normalizeBusinessPlan,
  parseModelJson,
} from "../src/services/businessPlan.js";

test("parses fenced Gemini JSON responses", () => {
  assert.deepEqual(parseModelJson('```json\n{"topOpportunity":"Test"}\n```'), {
    topOpportunity: "Test",
  });
  assert.deepEqual(parseModelJson('```\n{"topOpportunity":"Test"}\n```'), {
    topOpportunity: "Test",
  });
});

test("fallback plans include district stats and the exact plan shape", () => {
  const plan = createFallbackBusinessPlan("Grow sales", {
    district: "Mardan",
    totalStockPKR: 425000,
    diseasesCount: 3,
  });

  assert.deepEqual(Object.keys(plan), [
    "topOpportunity",
    "plan30Days",
    "unitEconomicsPKR",
  ]);
  assert.match(plan.topOpportunity, /Mardan/);
  assert.match(plan.plan30Days[0], /425,000/);
  assert.match(plan.plan30Days[1], /3 active crop alerts/);
  assert.equal(plan.plan30Days.length, 4);
  assert.ok(plan.plan30Days.every((step) => typeof step === "string" && step.length > 0));
  assert.ok(Object.values(plan.unitEconomicsPKR).every(Number.isFinite));
});

test("normalizes incomplete or malformed Gemini output without blanks or NaN", () => {
  const plan = normalizeBusinessPlan(
    {
      topOpportunity: "",
      steps: ["Week one: confirm demand."],
      unitEconomicsPKR: {
        initialInvestment: "not-a-number",
        projectedMonthlyRevenue: undefined,
        estimatedMonthlyProfit: -10,
      },
    },
    "Grow sales",
    { district: "Charsadda", totalStockPKR: 120000, diseasesCount: 1 },
  );

  assert.deepEqual(Object.keys(plan), [
    "topOpportunity",
    "plan30Days",
    "unitEconomicsPKR",
  ]);
  assert.ok(plan.topOpportunity.length > 0);
  assert.equal(plan.plan30Days.length, 4);
  assert.ok(plan.plan30Days.every((step) => typeof step === "string" && step.length > 0));
  assert.ok(Object.values(plan.unitEconomicsPKR).every(Number.isFinite));
});
