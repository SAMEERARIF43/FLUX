const GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY
const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash'
const LIVE = Boolean(GEMINI_KEY)

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function extractJson(text) {
  const match = text.match(/\{[\s\S]*\}/)
  if (!match) throw new Error('Model did not return JSON')
  return JSON.parse(match[0])
}

async function geminiGenerate({ parts, systemInstruction }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Gemini error ${res.status}`)
  const data = await res.json()
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw new Error('Empty Gemini response')
  return extractJson(text)
}

// 1. Farmer AI: File -> { crop, disease, severity, treatmentEn, treatmentUr, recommendedProduct }
export async function diagnoseCrop(imageFile) {
  if (!LIVE) {
    await delay(1200)
    return {
      crop: 'Wheat',
      disease: 'Leaf Rust',
      severity: 'moderate',
      treatmentEn: 'Spray a triazole fungicide (e.g. propiconazole) at first sign of pustules. Repeat after 14 days. Remove heavily infected leaves.',
      treatmentUr: 'پوسٹولز دیکھتے ہی ٹرائیازول فنگسائڈ (جیسے پروپیکونازول) چھڑکیں۔ 14 دن بعد دہرائیں۔ متاثرہ پتیاں ہٹا دیں۔',
      recommendedProduct: 'Propiconazole 250 EC',
    }
  }

  const base64 = await fileToBase64(imageFile)
  return geminiGenerate({
    systemInstruction:
      'You are an agricultural pathologist for crops in Pakistan (wheat, cotton, maize, rice, sugarcane, vegetables). Diagnose the plant disease from the image. Respond ONLY with JSON: {"crop": string, "disease": string, "severity": "low"|"moderate"|"high", "treatmentEn": string (2-3 sentences, practical for smallholder farmers), "treatmentUr": string (same treatment in Urdu), "recommendedProduct": string (specific product/active ingredient available in Pakistani agri-shops)}',
    parts: [
      { inlineData: { mimeType: imageFile.type || 'image/jpeg', data: base64 } },
      { text: 'Diagnose this crop disease.' },
    ],
  })
}

// 2. Shopkeeper AI: File -> { supplier, items: [{ name, qty, unitPrice }], udhaarEntry: { customer, amountPKR } }
export async function scanBill(imageFile) {
  if (!LIVE) {
    await delay(1200)
    return {
      supplier: 'AgroStar Distributors',
      items: [
        { name: 'Urea 46%', qty: 50, unit: 'bag', unitPrice: 2850 },
        { name: 'DAP 18-46-0', qty: 20, unit: 'bag', unitPrice: 9200 },
        { name: 'Propiconazole 250 EC', qty: 4, unit: 'bottle', unitPrice: 1450 },
      ],
      udhaarEntry: { customer: 'Muhammad Ramzan', amountPKR: 42500 },
    }
  }

  const base64 = await fileToBase64(imageFile)
  return geminiGenerate({
    systemInstruction:
      'You are an OCR assistant for agricultural supply shops in Pakistan. Read the handwritten/printed bill image. Respond ONLY with JSON: {"supplier": string, "items": [{"name": string, "qty": number, "unit": string, "unitPrice": number (PKR)}], "udhaarEntry": {"customer": string or null, "amountPKR": number or null} — udhaarEntry is credit/udhaar amount if mentioned, else nulls}',
    parts: [
      { inlineData: { mimeType: imageFile.type || 'image/jpeg', data: base64 } },
      { text: 'Extract the bill details.' },
    ],
  })
}

// 3. Founder AI: (goalText, liveStats) -> { summary, topOpportunity, unitEconomicsPKR, plan30Days: [] }
export async function generateBusinessPlan(goalText, liveStats = {}) {
  if (!LIVE) {
    await delay(1500)
    return {
      summary: 'FLUX connects smallholder farmers, rural agri-shops, and input suppliers in a single AI loop: leaf photo -> diagnosis -> nearby dealer -> digitized bill -> udhaar tracking.',
      topOpportunity: 'Agri-input shops lose 15-25% revenue to untracked udhaar and stock mismatches. FLUX turns every bill scan into live inventory + credit data.',
      unitEconomicsPKR: { revenuePerShopPerMonth: 18000, grossMarginPct: 35, cacPKR: 500, ltvPKR: 54000 },
      plan30Days: [
        'Week 1: Onboard 10 agri-shops in Peshawar/Charsadda with bill scanning',
        'Week 2: Launch farmer diagnosis widget; track demand_signals per product',
        'Week 3: Dealer map + wa.me reorder reminders; pilot udhaar ledger',
        'Week 4: Package SaaS pricing (PKR 1,500/shop/mo) and expand to Mardan',
      ],
    }
  }

  return geminiGenerate({
    systemInstruction:
      'You are a startup strategist for the Pakistani agri-input market. Given the founder goal and live platform stats, produce a grounded 30-day plan. Respond ONLY with JSON: {"summary": string, "topOpportunity": string, "unitEconomicsPKR": {"revenuePerShopPerMonth": number, "grossMarginPct": number, "cacPKR": number, "ltvPKR": number}, "plan30Days": [4 strings, one per week]}',
    parts: [{ text: `Goal: ${goalText}\nLive stats: ${JSON.stringify(liveStats)}` }],
  })
}
