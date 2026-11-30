import { PRODUCT_CATALOG } from './catalog'

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

export const MOCK_SHOPS = [
  {
    id: 'shop-1',
    name: 'GreenFields Agri Store',
    town: 'Peshawar',
    lat: 34.0151,
    lng: 71.5249,
    phone: '923001234567',
    inventory: [
      { product: 'Propiconazole 250 EC', qty: 12, unitPrice: 1450 },
      { product: 'Mancozeb 75 WP', qty: 30, unitPrice: 1050 },
      { product: 'Azoxystrobin + Propiconazole', qty: 6, unitPrice: 2100 },
    ],
    udhaar: [
      { customer: 'Muhammad Ramzan', amountPKR: 42500 },
      { customer: 'Abdul Rehman', amountPKR: 18300 },
    ],
  },
  {
    id: 'shop-2',
    name: 'Barani Traders',
    town: 'Charsadda',
    lat: 34.1089,
    lng: 71.728,
    phone: '923007654321',
    inventory: [
      { product: 'Mancozeb 75 WP', qty: 20, unitPrice: 1050 },
      { product: 'Emamectin Benzoate 5 SG', qty: 15, unitPrice: 850 },
      { product: 'Imidacloprid 70 WG', qty: 10, unitPrice: 950 },
    ],
    udhaar: [{ customer: 'Sajid Khan', amountPKR: 9600 }],
  },
  {
    id: 'shop-3',
    name: 'Khyber Agri Centre',
    town: 'Peshawar',
    lat: 34.005,
    lng: 71.56,
    phone: '923125550101',
    inventory: [
      { product: 'Propiconazole 250 EC', qty: 8, unitPrice: 1500 },
      { product: 'Chlorothalonil 75 WP', qty: 14, unitPrice: 1150 },
      { product: 'Azoxystrobin + Propiconazole', qty: 4, unitPrice: 2200 },
    ],
    udhaar: [
      { customer: 'Gul Nawaz', amountPKR: 27400 },
      { customer: 'Farmers Co-op Swabi', amountPKR: 61000 },
    ],
  },
  {
    id: 'shop-4',
    name: 'Swat Valley Supplies',
    town: 'Mardan',
    lat: 34.198,
    lng: 72.04,
    phone: '923335550202',
    inventory: [
      { product: 'Chlorothalonil 75 WP', qty: 18, unitPrice: 1100 },
      { product: 'Mancozeb 75 WP', qty: 22, unitPrice: 1000 },
      { product: 'Emamectin Benzoate 5 SG', qty: 9, unitPrice: 900 },
    ],
    udhaar: [{ customer: 'Naseer Ahmed', amountPKR: 15200 }],
  },
  {
    id: 'shop-5',
    name: 'Indus Agro Mart',
    town: 'Charsadda',
    lat: 34.12,
    lng: 71.7,
    phone: '923445550303',
    inventory: [
      { product: 'Propiconazole 250 EC', qty: 16, unitPrice: 1400 },
      { product: 'Imidacloprid 70 WG', qty: 12, unitPrice: 900 },
      { product: 'Chlorothalonil 75 WP', qty: 7, unitPrice: 1200 },
    ],
    udhaar: [
      { customer: 'Bilal Hussain', amountPKR: 8800 },
      { customer: 'Tajamul', amountPKR: 31900 },
    ],
  },
]

// -> seeded shop array
export async function getShops() {
  await delay(300)
  return MOCK_SHOPS
}

// -> writes demand_signals
export async function saveDiagnosis(d) {
  console.log('[dbService] saveDiagnosis', d)
  await delay(200)
  return { id: `mock-signal-${Date.now()}`, ...d }
}

// -> writes inventory/udhaar
export async function saveBillScan(b) {
  console.log('[dbService] saveBillScan', b)
  await delay(200)
  return { id: `mock-bill-${Date.now()}`, ...b }
}

// -> { diseasesCount, revenuePKR }
export async function getLiveStats() {
  await delay(300)
  return { diseasesCount: 12, revenuePKR: 45000 }
}
