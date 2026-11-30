import { db, isFirebaseReady } from '../firebase'
import {
  collection, getDocs, addDoc, query,
} from 'firebase/firestore'

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

export const MOCK_SHOPS = [
  {
    id: 'shop-1', name: 'GreenFields Agri Store', town: 'Peshawar',
    lat: 34.0151, lng: 71.5249, phone: '923001234567',
    inventory: ['Propiconazole 250 EC', 'Urea 46%', 'DAP 18-46-0', 'Chlorpyrifos 40EC'],
    udhaar: 125000,
  },
  {
    id: 'shop-2', name: 'Barani Traders', town: 'Charsadda',
    lat: 34.1089, lng: 71.7280, phone: '923007654321',
    inventory: ['Mancozeb 75WP', 'Urea 46%', 'NPK 15-15-15', 'Imidacloprid 70WG'],
    udhaar: 48000,
  },
  {
    id: 'shop-3', name: 'Khyber Agri Centre', town: 'Peshawar',
    lat: 34.0050, lng: 71.5600, phone: '923125550101',
    inventory: ['Propiconazole 250 EC', 'Azoxystrobin+Propiconazole', 'Urea 46%', 'Zinc Sulphate'],
    udhaar: 92000,
  },
  {
    id: 'shop-4', name: 'Swat Valley Supplies', town: 'Mardan',
    lat: 34.1980, lng: 72.0400, phone: '923335550202',
    inventory: ['Chlorothalonil 75WP', 'Urea 46%', 'DAP 18-46-0', 'Cartap Hydrochloride'],
    udhaar: 21000,
  },
  {
    id: 'shop-5', name: 'Indus Agro Mart', town: 'Charsadda',
    lat: 34.1200, lng: 71.7000, phone: '923445550303',
    inventory: ['Propiconazole 250 EC', 'Hexaconazole 5EC', 'Urea 46%', 'Borax'],
    udhaar: 67000,
  },
]

const MOCK_STATS = { diseasesCount: 37, revenuePKR: 1845000 }

// -> seeded shop array
export async function getShops() {
  if (!isFirebaseReady) {
    await delay(300)
    return MOCK_SHOPS
  }
  const snap = await getDocs(collection(db, 'shops'))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

// -> writes demand_signals
export async function saveDiagnosis(d) {
  const payload = {
    ...d,
    createdAt: new Date().toISOString(),
  }
  if (!isFirebaseReady) {
    await delay(300)
    return { id: `mock-signal-${Date.now()}`, ...payload }
  }
  const ref = await addDoc(collection(db, 'demand_signals'), payload)
  return { id: ref.id, ...payload }
}

// -> writes inventory/udhaar
export async function saveBillScan(b) {
  const totalPKR = (b.items || []).reduce((s, i) => s + (i.qty || 0) * (i.unitPrice || 0), 0)
  const payload = {
    supplier: b.supplier,
    items: b.items || [],
    udhaarEntry: b.udhaarEntry || null,
    totalPKR,
    scannedAt: new Date().toISOString(),
  }
  if (!isFirebaseReady) {
    await delay(300)
    return { id: `mock-bill-${Date.now()}`, ...payload }
  }
  const ref = await addDoc(collection(db, 'bill_scans'), payload)
  if (payload.udhaarEntry?.customer) {
    await addDoc(collection(db, 'udhaar'), {
      customer: payload.udhaarEntry.customer,
      amountPKR: payload.udhaarEntry.amountPKR,
      phone: b.shopPhone || null,
      shop: b.shopId || null,
      createdAt: payload.scannedAt,
    })
  }
  return { id: ref.id, ...payload }
}

// -> { diseasesCount, revenuePKR }
export async function getLiveStats() {
  if (!isFirebaseReady) {
    await delay(300)
    return MOCK_STATS
  }
  const signals = await getDocs(collection(db, 'demand_signals'))
  const bills = await getDocs(query(collection(db, 'bill_scans')))
  const revenuePKR = bills.docs.reduce((s, d) => s + (d.data().totalPKR || 0), 0)
  return { diseasesCount: signals.size, revenuePKR }
}
