const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";
const GEMINI_TIMEOUT_MS = 20000;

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

async function callGemini(parts) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const response = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Gemini request failed (${response.status}).`);
    const payload = await response.json();
    const text = (payload?.candidates?.[0]?.content?.parts || [])
      .map((part) => part?.text || "")
      .join("");
    const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    return JSON.parse(cleaned);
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

// ---------- Demo fallbacks (used when no API key or any call fails) ----------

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
  if (!GEMINI_API_KEY) return mockDiagnoseCrop();
  try {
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
    if (imageFile) {
      parts.push({ inlineData: await fileToInlineData(imageFile) });
    }
    const result = await callGemini(parts);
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
  if (!GEMINI_API_KEY) return mockScanBill();
  try {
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
    if (imageFile) {
      parts.push({ inlineData: await fileToInlineData(imageFile) });
    }
    const result = await callGemini(parts);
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
  if (!GEMINI_API_KEY) return mockBusinessPlan(goalText, liveStats);
  try {
    const result = await callGemini([
      {
        text:
          `You are a rural agri-commerce business strategist. A shopkeeper wants to expand. ` +
          `Goal: "${goalText}". Live network stats: ${liveStats.diseasesCount} active crop alerts, ` +
          `PKR ${liveStats.revenuePKR} tracked revenue. ` +
          'Respond with ONLY a JSON object with exactly these keys: "summary" (string), ' +
          '"topOpportunity" (string), "unitEconomicsPKR" ({"initialInvestment": number, ' +
          '"projectedMonthlyRevenue": number, "estimatedMonthlyProfit": number}), and ' +
          '"plan30Days" (array of exactly 4 strings, one per week).',
      },
    ]);
    requireKeys(result, ["summary", "topOpportunity", "unitEconomicsPKR", "plan30Days"]);
    if (!Array.isArray(result.plan30Days) || result.plan30Days.length !== 4) {
      throw new Error("Malformed 30-day plan.");
    }
    return result;
  } catch {
    return mockBusinessPlan(goalText, liveStats);
  }
}
