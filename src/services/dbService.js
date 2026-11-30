const MOCK_SHOPS = [
  {
    shopId: "shop-1",
    name: "Khyber Kissan Store",
    town: "Peshawar",
    lat: 34.0151,
    lng: 71.5249,
    phone: "923009112233",
    inventory: [
      { name: "Sona Urea (50kg Bag)", qty: 18, unitPrice: 4600 },
      { name: "Propiconazole Fungicide (Tilt 250ml)", qty: 12, unitPrice: 1850 },
      { name: "DAP Fertilizer (50kg)", qty: 9, unitPrice: 11800 },
    ],
    udhaar: [
      { customer: "Tariq Afridi", amountPKR: 14500, phone: "923001112233", status: "Pending" },
      { customer: "Gul Zaman", amountPKR: 8200, phone: "923129998877", status: "Pending" },
    ],
  },
  {
    shopId: "shop-2",
    name: "Charsadda Agri Center",
    town: "Charsadda",
    lat: 34.1495,
    lng: 71.7428,
    phone: "923015556677",
    inventory: [
      { name: "DAP Fertilizer (50kg)", qty: 15, unitPrice: 11700 },
      { name: "Neem Bio-Pesticide (1L)", qty: 20, unitPrice: 1400 },
    ],
    udhaar: [
      { customer: "Kamran Shah", amountPKR: 11000, phone: "923334445566", status: "Pending" },
    ],
  },
  {
    shopId: "shop-3",
    name: "Mardan Zarai Markaz",
    town: "Mardan",
    lat: 34.1989,
    lng: 72.0231,
    phone: "923457778899",
    inventory: [
      { name: "Hybrid Maize Seed (5kg)", qty: 25, unitPrice: 3200 },
      { name: "Propiconazole Fungicide (Tilt 250ml)", qty: 8, unitPrice: 1900 },
    ],
    udhaar: [
      { customer: "Sajid Khan", amountPKR: 19400, phone: "923451234567", status: "Pending" },
    ],
  },
];

let diseasesCount = 4;
let revenuePKR = 148500;
const recentSignals = [];

export async function getShops() {
  return MOCK_SHOPS.map((shop) => ({
    ...shop,
    inventory: shop.inventory.map((item) => ({ ...item })),
    udhaar: shop.udhaar.map((entry) => ({ ...entry })),
  }));
}

export async function saveDiagnosis(d) {
  diseasesCount += 1;
  recentSignals.unshift({ ...d, savedAt: new Date().toISOString() });
  if (recentSignals.length > 50) recentSignals.length = 50;
  return { ok: true, data: d };
}

export async function saveBillScan(b) {
  const added = (b.items || []).reduce(
    (sum, item) => sum + Number(item.qty || 0) * Number(item.unitPrice || 0),
    0
  );
  revenuePKR += added;

  const shop = MOCK_SHOPS.find((entry) => entry.shopId === b.shopId);
  if (shop) {
    (b.items || []).forEach((scanned) => {
      const existing = shop.inventory.find((item) => item.name === scanned.name);
      if (existing) {
        existing.qty += Number(scanned.qty || 0);
        existing.unitPrice = Number(scanned.unitPrice || 0);
      } else {
        shop.inventory.push({ ...scanned });
      }
    });
    if (b.udhaarEntry) {
      shop.udhaar.push({ ...b.udhaarEntry, status: "Pending" });
    }
  }

  return { ok: true, data: b };
}

export async function getLiveStats() {
  return { diseasesCount, revenuePKR, recentSignals: recentSignals.map((s) => ({ ...s })) };
}