const delay = (ms) => new Promise((r) => setTimeout(r, ms))

// 1. Farmer AI: File -> { crop, disease, severity, treatmentEn, treatmentUr, recommendedProduct }
export async function diagnoseCrop(imageFile) {
  await delay(2000)
  return {
    crop: 'Wheat',
    disease: 'Leaf Rust',
    severity: 'moderate',
    treatmentEn:
      'Spray Propiconazole 250 EC at 1 ml per litre of water at the first sign of orange pustules. Repeat once after 14 days. Remove and burn heavily infected leaves to slow spread.',
    treatmentUr:
      'نارنجی دھبوں کی پہلی علامت پر پروپیکونازول 250 ای سی کو 1 ملی لیٹر فی لیٹر پانی کے حساب سے چھڑکیں۔ 14 دن بعد دوبارہ چھڑکیں۔ متاثرہ پتیاں کاٹ کر جلا دیں۔',
    recommendedProduct: 'Propiconazole 250 EC',
  }
}

// 2. Shopkeeper AI: File -> { supplier, items: [{ name, qty, unitPrice }], udhaarEntry: { customer, amountPKR } }
export async function scanBill(imageFile) {
  await delay(2000)
  return {
    supplier: 'AgroStar Distributors',
    items: [
      { name: 'Urea 46%', qty: 50, unitPrice: 2850 },
      { name: 'DAP 18-46-0', qty: 20, unitPrice: 9200 },
      { name: 'Propiconazole 250 EC', qty: 4, unitPrice: 1450 },
    ],
    udhaarEntry: { customer: 'Muhammad Ramzan', amountPKR: 42500 },
  }
}

// 3. Founder AI: (goalText, liveStats) -> { summary, topOpportunity, unitEconomicsPKR, plan30Days: [] }
export async function generateBusinessPlan(goalText, liveStats = {}) {
  await delay(2000)
  return {
    summary:
      'FLUX connects smallholder farmers, rural agri-shops, and input suppliers in a single AI loop: leaf photo -> diagnosis -> nearby dealer -> digitized bill -> udhaar tracking.',
    topOpportunity:
      'Agri-input shops lose 15–25% revenue to untracked udhaar and stock mismatches. FLUX turns every bill scan into live inventory and credit data.',
    unitEconomicsPKR: {
      revenuePerShopPerMonth: 18000,
      grossMarginPct: 35,
      cacPKR: 500,
      ltvPKR: 54000,
    },
    plan30Days: [
      'Week 1: Onboard 10 agri-shops in Peshawar/Charsadda with bill scanning',
      'Week 2: Launch farmer diagnosis widget; track demand_signals per product',
      'Week 3: Dealer map + wa.me reorder reminders; pilot udhaar ledger',
      'Week 4: Package SaaS pricing (PKR 1,500/shop/mo) and expand to Mardan',
    ],
  }
}
