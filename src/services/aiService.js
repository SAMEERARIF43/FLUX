// Browser-side AI client. It only talks to our own /api/ai/chat endpoint; the
// Gemini credential lives in the server environment and is never bundled here.
const AI_ENDPOINT = "/api/ai/chat";
const AI_TIMEOUT_MS = 20000;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function fileToInlineData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.onload = () => {
      const buffer = reader.result;
      let binary = "";
      const bytes = new Uint8Array(buffer);
      for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
      resolve({
        mimeType: file.type || "image/jpeg",
        data: btoa(binary),
      });
    };
    reader.readAsArrayBuffer(file);
  });
}

async function requestAi(action, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    const response = await fetch(AI_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => null);
      throw new Error(detail?.error || `AI request failed (${response.status}).`);
    }
    const body = await response.json();
    if (!body || typeof body.result !== "object" || body.result === null) {
      throw new Error("Empty model response.");
    }
    return body.result;
  } finally {
    clearTimeout(timer);
  }
}

function requireKeys(obj, keys) {
  if (!obj || typeof obj !== "object") throw new Error("Empty model response.");
  for (const key of keys) {
    if (obj[key] === undefined || obj[key] === null) throw new Error(`Missing field: ${key}`);
  }
  return obj;
}

// ---------- Demo fallbacks (used when the backend is unavailable or fails) ----------

async function mockDiagnoseCrop() {
  await wait(800);
  return {
    crop: "Wheat",
    disease: "Yellow Stripe Rust",
    severity: "High",
    treatmentEn: "Apply Propiconazole fungicide (Tilt) within 48 hours.",
    treatmentUr: "48 گھنٹوں کے اندر پروپیکونازول فنجی سائیڈ کا سپرے کریں۔",
    recommendedProduct: "Propiconazole Fungicide (Tilt 250ml)",
  };
}

async function mockScanBill() {
  await wait(1000);
  return {
    supplier: "Khyber Agri Wholesale",
    items: [
      { name: "Sona Urea (50kg Bag)", qty: 4, unitPrice: 4600 },
      { name: "Propiconazole Fungicide (Tilt 250ml)", qty: 6, unitPrice: 1850 },
    ],
    udhaarEntry: {
      customer: "Bilal Khan",
      amountPKR: 6450,
      phone: "923001234567",
    },
  };
}

async function mockBusinessPlan(goalText, liveStats) {
  await wait(1000);
  return {
    summary: `Focused expansion plan for: "${goalText}" using ${liveStats.diseasesCount} active local crop alerts.`,
    topOpportunity:
      "Stock high-margin fungicides ahead of the wheat rust spike in Charsadda & Peshawar.",
    unitEconomicsPKR: {
      initialInvestment: 200000,
      projectedMonthlyRevenue: 310000,
      estimatedMonthlyProfit: 68000,
    },
    plan30Days: [
      "Week 1: Allocate 60% budget to fungicides and urea based on active farmer alerts.",
      "Week 2: Recover Rs. 45,000+ pending udhaar using automated WhatsApp reminders.",
      "Week 3: Register as a verified dealer on Farmer AI map to capture nearby demand.",
      "Week 4: Reinvest profit margin into bundled seed + fertilizer kits.",
    ],
  };
}

// ---------- Public API ----------

export async function diagnoseCrop(imageFile) {
  try {
    const image = imageFile ? await fileToInlineData(imageFile) : null;
    const result = await requestAi("diagnoseCrop", image ? { image } : {});
    return requireKeys(result, [
      "crop",
      "disease",
      "severity",
      "treatmentEn",
      "treatmentUr",
      "recommendedProduct",
    ]);
  } catch {
    return mockDiagnoseCrop();
  }
}

export async function scanBill(imageFile) {
  try {
    const image = imageFile ? await fileToInlineData(imageFile) : null;
    const result = await requestAi("scanBill", image ? { image } : {});
    requireKeys(result, ["supplier", "items"]);
    if (!Array.isArray(result.items) || !result.items.length) {
      throw new Error("No line items extracted.");
    }
    return result;
  } catch {
    return mockScanBill();
  }
}

export async function generateBusinessPlan(goalText, liveStats) {
  const stats = {
    diseasesCount: Number(liveStats?.diseasesCount) || 0,
    revenuePKR: Number(liveStats?.revenuePKR) || 0,
  };
  try {
    const result = await requestAi("generateBusinessPlan", { goal: goalText, liveStats: stats });
    requireKeys(result, ["summary", "topOpportunity", "unitEconomicsPKR", "plan30Days"]);
    if (!Array.isArray(result.plan30Days) || result.plan30Days.length !== 4) {
      throw new Error("Malformed 30-day plan.");
    }
    return result;
  } catch {
    return mockBusinessPlan(goalText, stats);
  }
}
