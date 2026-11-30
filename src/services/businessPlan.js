function textOr(value, fallback) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function amountOr(value, fallback = 0) {
  if (typeof value === "string" && !value.trim()) return fallback;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : fallback;
}

function formatPKR(value) {
  return Math.round(value).toLocaleString("en-US");
}

export function parseModelJson(text) {
  const cleaned = String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  if (!cleaned) throw new Error("Model did not return JSON.");

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("Model did not return JSON.");
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

export function createFallbackBusinessPlan(goalText, liveStats = {}) {
  const district = textOr(liveStats?.district, "your district");
  const goal = textOr(goalText, "grow local agricultural sales");
  const stockPKR = amountOr(liveStats?.totalStockPKR);
  const diseasesCount = Math.floor(amountOr(liveStats?.diseasesCount));
  const alertsLabel = `${diseasesCount} active crop alert${diseasesCount === 1 ? "" : "s"}`;
  const initialInvestment = Math.round(Math.max(25_000, stockPKR * 0.08) / 1000) * 1000;
  const projectedMonthlyRevenue = Math.round(Math.max(50_000, stockPKR * 0.32) / 1000) * 1000;
  const estimatedMonthlyProfit = Math.round(projectedMonthlyRevenue * 0.12);

  return {
    topOpportunity:
      diseasesCount > 0
        ? `Use ${alertsLabel} in ${district} to confirm crop needs and prioritize locally available treatments.`
        : `Audit ${district} stock and speak with growers to identify the next verified local demand opportunity.`,
    plan30Days: [
      `Week 1: Review PKR ${formatPKR(stockPKR)} of stock in ${district} and flag products tied to current crop alerts.`,
      `Week 2: Contact growers and dealers in ${district} to verify needs behind the ${alertsLabel} before reordering.`,
      `Week 3: Cap a trial restock at PKR ${formatPKR(initialInvestment)} and prioritize products with confirmed demand.`,
      `Week 4: Compare sell-through and margin against the goal “${goal}” and adjust next month’s order.`,
    ],
    unitEconomicsPKR: {
      initialInvestment,
      projectedMonthlyRevenue,
      estimatedMonthlyProfit,
    },
  };
}

export function normalizeBusinessPlan(result, goalText, liveStats = {}) {
  const fallback = createFallbackBusinessPlan(goalText, liveStats);
  const sourceSteps = Array.isArray(result?.plan30Days)
    ? result.plan30Days
    : Array.isArray(result?.steps)
      ? result.steps
      : [];
  const plan30Days = sourceSteps
    .map((step) => (typeof step === "string" ? step.trim() : ""))
    .filter(Boolean)
    .slice(0, 4);

  while (plan30Days.length < 4) {
    plan30Days.push(fallback.plan30Days[plan30Days.length]);
  }

  const economics = result?.unitEconomicsPKR;
  return {
    topOpportunity: textOr(result?.topOpportunity, fallback.topOpportunity),
    plan30Days,
    unitEconomicsPKR: {
      initialInvestment: amountOr(
        economics?.initialInvestment,
        fallback.unitEconomicsPKR.initialInvestment,
      ),
      projectedMonthlyRevenue: amountOr(
        economics?.projectedMonthlyRevenue,
        fallback.unitEconomicsPKR.projectedMonthlyRevenue,
      ),
      estimatedMonthlyProfit: amountOr(
        economics?.estimatedMonthlyProfit,
        fallback.unitEconomicsPKR.estimatedMonthlyProfit,
      ),
    },
  };
}
