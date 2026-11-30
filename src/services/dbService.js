import { isFirebaseReady } from '../firebase'
import { PRODUCT_CATALOG } from './catalog'
import { SEED_SHOPS } from './seedData'

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

// Firestore retries failed writes for a long time when the DB is missing —
// cap every call so the UI never hangs on a spinner.
const FS_TIMEOUT_MS = 8000
function fsCall(promise, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${FS_TIMEOUT_MS}ms`)), FS_TIMEOUT_MS),
    ),
  ])
}

// Keep the old export name so existing imports don't break.
export const MOCK_SHOPS = SEED_SHOPS
const loadFirestore = () => import('../firebaseFirestore')

const FALLBACK_STATS = { diseasesCount: 12, revenuePKR: 45000 }

function catalogUnitPrice(name) {
  const product = PRODUCT_CATALOG.find(
    (p) => p.name.toLowerCase() === String(name || '').toLowerCase(),
  )
  if (!product) return 0
  const nums = product.priceRangePKR.match(/\d[\d,]*/g)?.map((n) => Number(n.replace(/,/g, '')))
  if (!nums?.length) return 0
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

function mockId(prefix) {
  return `${prefix}-${Date.now()}`
}

// Normalize a shop doc for the UI: expose both `id`/`shopId`, and give each
// inventory item both `product` (catalog name) and `name` (display name).
function normalizeShop(shop) {
  const id = shop.id ?? shop.shopId
  return {
    ...shop,
    id,
    shopId: id,
    inventory: (shop.inventory || []).map((i) => ({
      ...i,
      product: i.product ?? i.name,
      name: i.name ?? i.product,
    })),
  }
}

// -> seeded shop array (Firestore, falls back to local seed data)
export async function getShops() {
  if (!isFirebaseReady) {
    await delay(300)
    return SEED_SHOPS.map(normalizeShop)
  }
  try {
    const { db, collection, getDocs } = await loadFirestore()
    const snap = await fsCall(getDocs(collection(db, 'shops')), 'getShops')
    if (snap.empty) return SEED_SHOPS.map(normalizeShop)
    return snap.docs.map((d) => normalizeShop({ id: d.id, ...d.data() }))
  } catch (err) {
    console.error('[dbService] getShops failed, using seed data', err)
    return SEED_SHOPS.map(normalizeShop)
  }
}

// -> writes demand_signals (never throws)
export async function saveDiagnosis(d) {
  if (!isFirebaseReady) {
    console.log('[dbService] saveDiagnosis (mock)', d)
    await delay(200)
    return { ok: true, id: mockId('mock-signal'), ...d }
  }
  try {
    const { db, addDoc, collection, serverTimestamp } = await loadFirestore()
    const ref = await fsCall(addDoc(collection(db, 'demand_signals'), {
      ...d,
      createdAt: serverTimestamp(),
    }), 'saveDiagnosis')
    return { ok: true, id: ref.id, ...d }
  } catch (err) {
    console.error('[dbService] saveDiagnosis failed', err)
    return { ok: false, id: mockId('mock-signal'), ...d }
  }
}

// -> updates shop inventory + appends udhaar (never throws)
export async function saveBillScan(b) {
  if (!isFirebaseReady) {
    console.log('[dbService] saveBillScan (mock)', b)
    await delay(200)
    return { ok: true, id: mockId('mock-bill'), ...b }
  }
  try {
    const { db, collection, doc, getDoc, getDocs, setDoc } = await loadFirestore()
    const shopsSnap = await fsCall(getDocs(collection(db, 'shops')), 'saveBillScan.shops')
    const shopId = b.shopId || b.shop?.shopId || shopsSnap.docs[0]?.id
    if (!shopId) return { ok: false, id: mockId('mock-bill'), ...b }

    const shopRef = doc(db, 'shops', shopId)
    const shopSnap = await fsCall(getDoc(shopRef), 'saveBillScan.getShop')
    if (!shopSnap.exists()) return { ok: false, id: mockId('mock-bill'), ...b }

    const shop = shopSnap.data()
    const inventory = (shop.inventory || []).map((i) => ({ ...i }))

    for (const item of b.items || []) {
      const name = String(item.name || '').toLowerCase()
      const idx = inventory.findIndex((i) => {
        const candidates = [i.product, i.name].filter(Boolean).map((p) => String(p).toLowerCase())
        return candidates.some((p) => p === name || p.includes(name) || name.includes(p))
      })
      if (idx >= 0) {
        inventory[idx] = {
          ...inventory[idx],
          qty: (inventory[idx].qty || 0) + (item.qty || 1),
          unitPrice: item.unitPrice ?? inventory[idx].unitPrice,
        }
      } else {
        inventory.push({
          product: item.name,
          qty: item.qty || 1,
          unitPrice: item.unitPrice ?? 0,
        })
      }
    }

    const udhaar = [...(shop.udhaar || [])]
    if (b.udhaarEntry?.customer) {
      udhaar.push({
        customer: b.udhaarEntry.customer,
        amountPKR: b.udhaarEntry.amountPKR ?? 0,
        phone: b.udhaarEntry.phone || b.shopPhone || shop.phone || null,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      })
    }

    await fsCall(setDoc(shopRef, { inventory, udhaar }, { merge: true }), 'saveBillScan.setShop')
    return { ok: true, id: mockId('bill'), ...b }
  } catch (err) {
    console.error('[dbService] saveBillScan failed', err)
    return { ok: false, id: mockId('mock-bill'), ...b }
  }
}

// -> shops stocking productName (qty > 0), each with `match: { qty, unitPrice }`
export async function getShopsForProduct(productName) {
  const shops = await getShops()
  const needle = String(productName || '').toLowerCase()
  return shops
    .map((shop) => {
      const item = (shop.inventory || []).find((i) => {
        const candidates = [i.product, i.name].filter(Boolean).map((p) => String(p).toLowerCase())
        return candidates.some((p) => p === needle || p.includes(needle) || needle.includes(p))
      })
      if (!item || !(item.qty > 0)) return null
      return { ...shop, match: { qty: item.qty, unitPrice: item.unitPrice } }
    })
    .filter(Boolean)
}

// -> wa.me URL with URL-encoded message (phone must be digits with country code, e.g. 923001234567)
export function whatsappLink(phone, message) {
  const digits = String(phone || '').replace(/\D/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(message || '')}`
}

// -> { diseasesCount, revenuePKR }
export async function getLiveStats() {
  if (!isFirebaseReady) {
    await delay(300)
    return FALLBACK_STATS
  }
  try {
    const { db, collection, getDocs } = await loadFirestore()
    const snap = await fsCall(getDocs(collection(db, 'demand_signals')), 'getLiveStats')
    // Empty collection (fresh/misconfigured DB) -> demo fallback stats.
    if (snap.empty) return FALLBACK_STATS
    let revenuePKR = 0
    snap.forEach((d) => {
      revenuePKR += catalogUnitPrice(d.data().product)
    })
    return { diseasesCount: snap.size, revenuePKR }
  } catch (err) {
    console.error('[dbService] getLiveStats failed', err)
    return FALLBACK_STATS
  }
}
