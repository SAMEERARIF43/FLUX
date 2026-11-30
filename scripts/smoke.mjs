// Smoke test: exercises services through Vite SSR so import.meta.env works.
// Run: node scripts/smoke.mjs
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const load = (p) => server.ssrLoadModule(p)

const ai = await load('/src/services/aiService.js')
const db = await load('/src/services/dbService.js')

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}

// --- dbService ---
try {
  const shops = await db.getShops()
  check('getShops returns array', Array.isArray(shops) && shops.length === 5, `${shops.length} shops`)
  check('shop has shopId+id+phone', Boolean(shops[0].shopId && shops[0].id && shops[0].phone), shops[0].shopId)
  check('inventory item has name+product', Boolean(shops[0].inventory[0].name && shops[0].inventory[0].product))
  const dealers = await db.getShopsForProduct('Propiconazole 250 EC')
  check('getShopsForProduct', dealers.length >= 2 && dealers.every((s) => s.match), `${dealers.length} dealers`)
  const link = db.whatsappLink(shops[0].phone, 'Assalam-o-Alaikum!')
  check('whatsappLink', link.startsWith('https://wa.me/923001234567?text='), link.slice(0, 60))
} catch (e) {
  check('dbService block', false, e.message)
}

try {
  const stats = await db.getLiveStats()
  check('getLiveStats shape', typeof stats.diseasesCount === 'number' && typeof stats.revenuePKR === 'number', JSON.stringify(stats))
} catch (e) {
  check('getLiveStats', false, e.message)
}

// --- saveDiagnosis / saveBillScan (mock-safe, never throw) ---
try {
  const d = await db.saveDiagnosis({ crop: 'Wheat', disease: 'Test', product: 'Propiconazole 250 EC' })
  check('saveDiagnosis ok flag', d.ok === true || d.ok === false, `ok=${d.ok}`)
  const b = await db.saveBillScan({ shopId: 'shop-1', supplier: 'T', items: [{ name: 'Propiconazole 250 EC', qty: 1, unitPrice: 100 }], udhaarEntry: { customer: 'X', amountPKR: 100, phone: '92300' } })
  check('saveBillScan ok flag', typeof b.ok === 'boolean', `ok=${b.ok}`)
} catch (e) {
  check('save* functions', false, e.message)
}

// --- aiService: sample/SVG fallbacks (no DOM needed) ---
const svgFile = { name: 'diseased-leaf.svg', type: 'image/svg+xml' }
try {
  const t0 = Date.now()
  const diag = await ai.diagnoseCrop(svgFile)
  check('diagnoseCrop SVG fallback', diag.crop === 'Wheat' && typeof diag.treatmentUr === 'string', `${Date.now() - t0}ms`)
} catch (e) {
  check('diagnoseCrop SVG fallback', false, e.message)
}
try {
  const bill = await ai.scanBill({ name: 'handwritten-bill.svg', type: 'image/svg+xml' })
  check('scanBill SVG fallback', Array.isArray(bill.items) && bill.udhaarEntry, '')
} catch (e) {
  check('scanBill SVG fallback', false, e.message)
}

// --- aiService: live text call (generateBusinessPlan, no DOM needed) ---
try {
  const t0 = Date.now()
  const plan = await ai.generateBusinessPlan('Test goal', { diseasesCount: 12, revenuePKR: 45000 })
  const ms = Date.now() - t0
  const ue = plan.unitEconomicsPKR
  check(
    'generateBusinessPlan',
    typeof plan.summary === 'string' && Array.isArray(plan.plan30Days) && plan.plan30Days.length === 4 &&
      ue && typeof ue.initialInvestment === 'number' && typeof ue.projectedMonthlyRevenue === 'number' && typeof ue.estimatedMonthlyProfit === 'number',
    `${ms}ms`,
  )
} catch (e) {
  check('generateBusinessPlan', false, e.message)
}

await server.close()
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
