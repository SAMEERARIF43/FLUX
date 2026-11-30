import { getGenerativeModel } from 'firebase/ai'
import { aiLogic } from '../firebase'
import { PRODUCT_CATALOG } from './catalog'
import { FALLBACK_DIAGNOSIS, FALLBACK_BILL_SCAN } from './fallbacks'

const GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY
const MODEL_NAME = import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash'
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
        phone: { type: 'string' },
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
    unitEconomicsPKR: {
      type: 'object',
      properties: {
        initialInvestment: { type: 'number' },
        projectedMonthlyRevenue: { type: 'number' },
        estimatedMonthlyProfit: { type: 'number' },
      },
      required: ['initialInvestment', 'projectedMonthlyRevenue', 'estimatedMonthlyProfit'],
    },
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

async function callGeminiRest({ parts, schema }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${GEMINI_KEY}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: schema,
        temperature: 0.2,
      },
    }),
  })
  if (!res.ok) throw new Error(`Gemini REST error ${res.status}`)
  const data = await res.json()
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw new Error('Empty Gemini response')
  return extractJson(text)
}

async function callGemini({ label, prompt, imageFile, schema }) {
  const parts = [{ text: prompt }]
  if (imageFile) {
    const { base64, mimeType } = await resizeImage(imageFile)
    parts.push({ inlineData: { mimeType, data: base64 } })
  }

  const backends = []
  if (aiLogic) backends.push('aiLogic')
  if (GEMINI_KEY) backends.push('rest')
  if (!backends.length) {
    throw new Error('No Gemini backend configured (missing VITE_FIREBASE_* or VITE_GEMINI_API_KEY)')
  }

  let lastErr
  for (const backend of backends) {
    const model =
      backend === 'aiLogic'
        ? getGenerativeModel(aiLogic, {
            model: MODEL_NAME,
            generationConfig: {
              responseMimeType: 'application/json',
              responseSchema: schema,
              temperature: 0.2,
            },
          })
        : null

    for (let attempt = 1; attempt <= 2; attempt++) {
      const started = performance.now()
      try {
        const result =
          backend === 'aiLogic'
            ? extractJson((await withTimeout(model.generateContent(parts), label)).response.text())
            : await callGeminiRest({ label, parts, schema })
        console.log(`[aiService] ${label} ok via ${backend} in ${Math.round(performance.now() - started)}ms (attempt ${attempt})`)
        return result
      } catch (err) {
        lastErr = err
        console.warn(`[aiService] ${label} via ${backend} attempt ${attempt} failed after ${Math.round(performance.now() - started)}ms:`, err.message)
      }
    }
  }
  throw new Error(`Gemini call failed (${label}): ${lastErr?.message || 'unknown error'}`)
}

const SAMPLE_NAME_RE = /sample|diseased-leaf|handwritten-bill/i

function isSampleFile(file) {
  return SAMPLE_NAME_RE.test(file?.name || '')
}

// Gemini cannot read SVG — always use the cached fallback for SVG inputs.
function isSvgFile(file) {
  return /svg/i.test(file?.type || '') || /\.svg$/i.test(file?.name || '')
}

const str = (v, fallback = '') => (typeof v === 'string' && v.trim() ? v : fallback)
const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback)

function normalizeDiagnosis(r) {
  const severity = ['Low', 'Medium', 'High'].includes(r?.severity) ? r.severity : 'Medium'
  const product = CATALOG_NAMES.includes(r?.recommendedProduct)
    ? r.recommendedProduct
    : CATALOG_NAMES[0]
  return {
    crop: str(r?.crop, 'Unknown crop'),
    disease: str(r?.disease, 'Unknown'),
    severity,
    treatmentEn: str(r?.treatmentEn, 'Consult a local agronomist for treatment.'),
    treatmentUr: str(r?.treatmentUr, 'مقامی ماہرِ زراعت سے مشورہ لیں۔'),
    recommendedProduct: product,
  }
}

function normalizeBill(r) {
  const items = Array.isArray(r?.items)
    ? r.items
        .map((i) => ({
          name: str(i?.name, 'Unknown item'),
          qty: num(i?.qty, 1),
          unitPrice: num(i?.unitPrice, 0),
        }))
        .filter((i) => i.name !== 'Unknown item' || i.qty > 0)
    : []
  return {
    supplier: str(r?.supplier, 'Unknown'),
    items,
    udhaarEntry: {
      customer: str(r?.udhaarEntry?.customer, 'Unknown'),
      amountPKR: num(r?.udhaarEntry?.amountPKR, 0),
      phone: str(r?.udhaarEntry?.phone, ''),
    },
  }
}

function normalizePlan(r) {
  const days = Array.isArray(r?.plan30Days) ? r.plan30Days.map((d) => str(d)) : []
  while (days.length < 4) days.push('')
  const ue = r?.unitEconomicsPKR
  const unitEconomicsPKR =
    ue && typeof ue === 'object'
      ? {
          initialInvestment: num(ue.initialInvestment, 0),
          projectedMonthlyRevenue: num(ue.projectedMonthlyRevenue, 0),
          estimatedMonthlyProfit: num(ue.estimatedMonthlyProfit, 0),
        }
      : { initialInvestment: 0, projectedMonthlyRevenue: 0, estimatedMonthlyProfit: 0 }
  return {
    summary: str(r?.summary),
    topOpportunity: str(r?.topOpportunity),
    unitEconomicsPKR,
    plan30Days: days.slice(0, 4),
  }
}

// 1. Farmer AI: File -> { crop, disease, severity, treatmentEn, treatmentUr, recommendedProduct }
export async function diagnoseCrop(imageFile) {
  const prompt = `You are an agronomist advising small farmers in Khyber Pakhtunkhwa, Pakistan.
Identify the crop and disease from this photo. If the plant looks healthy, set disease to "Healthy" and choose the most relevant preventive product.
Give a short practical treatment (max 3 sentences) in English, and the same advice in simple Urdu script (treatmentUr must contain ONLY Urdu script — no English words).
recommendedProduct must be one of the allowed catalog products.`

  if (isSvgFile(imageFile)) {
    console.warn('[aiService] diagnoseCrop: SVG input, using fallback')
    return FALLBACK_DIAGNOSIS
  }

  try {
    const result = await callGemini({
      label: 'diagnoseCrop',
      prompt,
      imageFile,
      schema: DIAGNOSIS_SCHEMA,
    })
    return normalizeDiagnosis(result)
  } catch (err) {
    if (isSampleFile(imageFile)) {
      console.warn('[aiService] diagnoseCrop live call failed, using fallback:', err.message)
      return FALLBACK_DIAGNOSIS
    }
    throw new Error(`Could not analyze the image, please try again (${err.message})`)
  }
}

// 2. Shopkeeper AI: File -> { supplier, items: [{ name, qty, unitPrice }], udhaarEntry: { customer, amountPKR } }
export async function scanBill(imageFile) {
  const prompt = `Read this handwritten or printed bill from an agricultural supply shop (text may be English or Urdu).
Extract: the supplier name, every line item with numeric qty and unitPrice in PKR, and the credit (udhaar) entry — the customer name and total amount owed.
If a field is missing use "Unknown" for names and 0 for amounts.`

  if (isSvgFile(imageFile)) {
    console.warn('[aiService] scanBill: SVG input, using fallback')
    return FALLBACK_BILL_SCAN
  }

  try {
    const result = await callGemini({
      label: 'scanBill',
      prompt,
      imageFile,
      schema: BILL_SCHEMA,
    })
    return normalizeBill(result)
  } catch (err) {
    if (isSampleFile(imageFile)) {
      console.warn('[aiService] scanBill live call failed, using fallback:', err.message)
      return FALLBACK_BILL_SCAN
    }
    throw new Error(`Could not analyze the image, please try again (${err.message})`)
  }
}

const ASSISTANT_SCHEMA = {
  type: 'object',
  properties: { answer: { type: 'string' } },
  required: ['answer'],
}

// AssistantBar: (question, { district, language }) -> { answer }
export async function askAssistant(question, { district = '', language = 'EN' } = {}) {
  const langName = { EN: 'English', UR: 'Urdu', PS: 'Pashto' }[language] || 'English'
  const prompt = `You are a helpful assistant for FLUX, an agri-input marketplace in Pakistan (farmer leaf diagnosis, shop bill scanning, udhaar tracking).
Answer the user's question briefly and practically in ${langName}. If the question is unrelated to agriculture or the platform, politely steer back to farming topics. Keep it under 3 sentences.
District context: ${district || 'Pakistan'}.

Question: ${question}`

  try {
    const result = await callGemini({ label: 'askAssistant', prompt, schema: ASSISTANT_SCHEMA })
    return { answer: str(result?.answer, '') }
  } catch (err) {
    throw new Error(`Could not get an answer right now, please try again (${err.message})`)
  }
}

// 3. Founder AI: (goalText, liveStats) -> { summary, topOpportunity, unitEconomicsPKR, plan30Days: [] }
export async function generateBusinessPlan(goalText, liveStats = {}) {
  const prompt = `You are a startup strategist. FLUX is an agri-input marketplace connecting farmers and shopkeepers in Pakistan.
Given the founder's goal and the platform's live stats, produce a concrete, short, grounded plan. All money in PKR. unitEconomicsPKR must be an object with numeric PKR fields: initialInvestment, projectedMonthlyRevenue, estimatedMonthlyProfit.
plan30Days must contain exactly 4 strings, one per week.

Goal: ${goalText}
Live stats: ${JSON.stringify(liveStats)}`

  try {
    const result = await callGemini({
      label: 'generateBusinessPlan',
      prompt,
      schema: PLAN_SCHEMA,
    })
    return normalizePlan(result)
  } catch (err) {
    throw new Error(`Could not generate the plan, please try again (${err.message})`)
  }
}
