import { getGenerativeModel } from 'firebase/ai'
import { aiLogic } from '../firebase'
import { PRODUCT_CATALOG } from './catalog'
import { FALLBACK_DIAGNOSIS, FALLBACK_BILL_SCAN } from './fallbacks'

const MODEL_NAME = 'gemini-2.5-flash'
const TIMEOUT_MS = 20000
const CATALOG_NAMES = PRODUCT_CATALOG.map((p) => p.name)

const DIAGNOSIS_SCHEMA = {
  type: 'object',
  properties: {
    crop: { type: 'string' },
    disease: { type: 'string' },
    severity: { type: 'string', enum: ['Low', 'Medium', 'High'] },
    treatmentEn: { type: 'string' },
    treatmentUr: { type: 'string' },
    recommendedProduct: { type: 'string', enum: CATALOG_NAMES },
  },
  required: ['crop', 'disease', 'severity', 'treatmentEn', 'treatmentUr', 'recommendedProduct'],
}

const BILL_SCHEMA = {
  type: 'object',
  properties: {
    supplier: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          qty: { type: 'number' },
          unitPrice: { type: 'number' },
        },
        required: ['name', 'qty', 'unitPrice'],
      },
    },
    udhaarEntry: {
      type: 'object',
      properties: {
        customer: { type: 'string' },
        amountPKR: { type: 'number' },
      },
      required: ['customer', 'amountPKR'],
    },
  },
  required: ['supplier', 'items', 'udhaarEntry'],
}

const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    topOpportunity: { type: 'string' },
    unitEconomicsPKR: { type: 'string' },
    plan30Days: { type: 'array', items: { type: 'string' }, minItems: 4, maxItems: 4 },
  },
  required: ['summary', 'topOpportunity', 'unitEconomicsPKR', 'plan30Days'],
}

function extractJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    const match = text.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('Model did not return JSON')
    return JSON.parse(match[0])
  }
}

async function resizeImage(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const dataUrl = canvas.toDataURL('image/jpeg', 0.8)
  return { base64: dataUrl.split(',')[1], mimeType: 'image/jpeg' }
}

function withTimeout(promise, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${TIMEOUT_MS}ms`)), TIMEOUT_MS),
    ),
  ])
}

async function callGemini({ label, prompt, imageFile, schema }) {
  if (!aiLogic) throw new Error('Firebase AI Logic is not configured (missing VITE_FIREBASE_* env vars)')

  const model = getGenerativeModel(aiLogic, {
    model: MODEL_NAME,
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: schema,
      temperature: 0.2,
    },
  })

  const parts = [{ text: prompt }]
  if (imageFile) {
    const { base64, mimeType } = await resizeImage(imageFile)
    parts.push({ inlineData: { mimeType, data: base64 } })
  }

  let lastErr
  for (let attempt = 1; attempt <= 2; attempt++) {
    const started = performance.now()
    try {
      const result = await withTimeout(model.generateContent(parts), label)
      const text = result.response.text()
      console.log(`[aiService] ${label} ok in ${Math.round(performance.now() - started)}ms (attempt ${attempt})`)
      return extractJson(text)
    } catch (err) {
      lastErr = err
      console.warn(`[aiService] ${label} attempt ${attempt} failed after ${Math.round(performance.now() - started)}ms:`, err.message)
    }
  }
  throw new Error(`Gemini call failed (${label}): ${lastErr?.message || 'unknown error'}`)
}

function isSampleFile(file) {
  return /sample/i.test(file?.name || '')
}

// 1. Farmer AI: File -> { crop, disease, severity, treatmentEn, treatmentUr, recommendedProduct }
export async function diagnoseCrop(imageFile) {
  const prompt = `You are an agronomist advising small farmers in Khyber Pakhtunkhwa, Pakistan.
Identify the crop and disease from this photo. If the plant looks healthy, set disease to "Healthy" and choose the most relevant preventive product.
Give a short practical treatment (max 3 sentences) in English, and the same advice in simple Urdu script (treatmentUr must contain ONLY Urdu script — no English words).
recommendedProduct must be one of the allowed catalog products.`

  try {
    const result = await callGemini({
      label: 'diagnoseCrop',
      prompt,
      imageFile,
      schema: DIAGNOSIS_SCHEMA,
    })
    if (!CATALOG_NAMES.includes(result.recommendedProduct)) {
      result.recommendedProduct = CATALOG_NAMES[0]
    }
    return result
  } catch (err) {
    if (isSampleFile(imageFile)) {
      console.warn('[aiService] diagnoseCrop live call failed, using fallback:', err.message)
      return FALLBACK_DIAGNOSIS
    }
    throw err
  }
}

// 2. Shopkeeper AI: File -> { supplier, items: [{ name, qty, unitPrice }], udhaarEntry: { customer, amountPKR } }
export async function scanBill(imageFile) {
  const prompt = `Read this handwritten or printed bill from an agricultural supply shop (text may be English or Urdu).
Extract: the supplier name, every line item with numeric qty and unitPrice in PKR, and the credit (udhaar) entry — the customer name and total amount owed.
If a field is missing use "Unknown" for names and 0 for amounts.`

  try {
    return await callGemini({
      label: 'scanBill',
      prompt,
      imageFile,
      schema: BILL_SCHEMA,
    })
  } catch (err) {
    if (isSampleFile(imageFile)) {
      console.warn('[aiService] scanBill live call failed, using fallback:', err.message)
      return FALLBACK_BILL_SCAN
    }
    throw err
  }
}

// 3. Founder AI: (goalText, liveStats) -> { summary, topOpportunity, unitEconomicsPKR, plan30Days: [] }
export async function generateBusinessPlan(goalText, liveStats = {}) {
  const prompt = `You are a startup strategist. FLUX is an agri-input marketplace connecting farmers and shopkeepers in Pakistan.
Given the founder's goal and the platform's live stats, produce a concrete, short, grounded plan. All money in PKR. unitEconomicsPKR must be a single short string summarizing revenue, margin, CAC and LTV in PKR.
plan30Days must contain exactly 4 strings, one per week.

Goal: ${goalText}
Live stats: ${JSON.stringify(liveStats)}`

  return callGemini({
    label: 'generateBusinessPlan',
    prompt,
    schema: PLAN_SCHEMA,
  })
}
