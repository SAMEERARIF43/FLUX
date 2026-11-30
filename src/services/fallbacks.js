// Cached demo responses returned when a "sample-*" image is used and the
// live Gemini call fails or times out. Keeps the pitch demo alive offline.

export const FALLBACK_DIAGNOSIS = {
  crop: 'Wheat',
  disease: 'Leaf Rust',
  severity: 'Medium',
  treatmentEn:
    'Spray Propiconazole 250 EC at 1 ml per litre of water at the first sign of orange pustules. Repeat once after 14 days. Remove and burn heavily infected leaves to slow spread.',
  treatmentUr:
    'نارنجی دھبوں کی پہلی علامت پر پروپیکونازول 250 ای سی کو 1 ملی لیٹر فی لیٹر پانی کے حساب سے چھڑکیں۔ 14 دن بعد دوبارہ چھڑکیں۔ متاثرہ پتیاں کاٹ کر جلا دیں۔',
  recommendedProduct: 'Propiconazole 250 EC',
}

export const FALLBACK_BILL_SCAN = {
  supplier: 'AgroStar Distributors',
  items: [
    { name: 'Urea 46%', qty: 50, unitPrice: 2850 },
    { name: 'DAP 18-46-0', qty: 20, unitPrice: 9200 },
    { name: 'Propiconazole 250 EC', qty: 4, unitPrice: 1450 },
  ],
  udhaarEntry: { customer: 'Muhammad Ramzan', amountPKR: 42500 },
}
