const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function diagnoseCrop(_imageFile) {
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

export async function scanBill(_imageFile) {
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

export async function generateBusinessPlan(goalText, liveStats) {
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