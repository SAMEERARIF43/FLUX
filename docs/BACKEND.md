# FLUX — Backend API for UI (Member 2)

All AI and data access lives in two service modules. Import them — do not call
Firebase or Gemini directly.

## Setup

```bash
npm i
cp .env.example .env   # fill in values (sent privately)
npm run dev
```

The app runs on **mock/seed fallbacks** even with no `.env`, so UI work never
blocks on backend config.

## `src/services/aiService.js`

Live Gemini calls via Firebase AI Logic (`gemini-2.5-flash`), JSON-schema
constrained, 20s timeout + 1 retry. Every function resolves with the documented
shape (missing fields are filled with safe defaults — never `undefined`) or
rejects with a user-friendly `Error`.

### `diagnoseCrop(imageFile: File) -> Promise<Diagnosis>`

Typical duration: **5–15s** (first call may be slower).

```json
{
  "crop": "Wheat",
  "disease": "Leaf Rust",
  "severity": "Medium",
  "treatmentEn": "Spray Propiconazole 250 EC at 1 ml per litre of water...",
  "treatmentUr": "نارنجی دھبوں کی پہلی علامت پر پروپیکونازول...",
  "recommendedProduct": "Propiconazole 250 EC"
}
```

- `severity` is always `"Low" | "Medium" | "High"`.
- `treatmentUr` is Urdu script only — render it right-to-left if needed.
- `recommendedProduct` is always one of the `PRODUCT_CATALOG` names.
- Healthy plants return `disease: "Healthy"`.

### `scanBill(imageFile: File) -> Promise<BillScan>`

Typical duration: **5–15s**.

```json
{
  "supplier": "AgroStar Distributors",
  "items": [
    { "name": "Urea 46%", "qty": 50, "unitPrice": 2850 },
    { "name": "DAP 18-46-0", "qty": 20, "unitPrice": 9200 }
  ],
  "udhaarEntry": { "customer": "Muhammad Ramzan", "amountPKR": 42500 }
}
```

- `items` may be `[]`; `udhaarEntry.customer`/`amountPKR` default to
  `"Unknown"`/`0` when no credit is on the bill.

### `generateBusinessPlan(goalText: string, liveStats?: object) -> Promise<BusinessPlan>`

Typical duration: **3–8s**.

```json
{
  "summary": "FLUX connects smallholder farmers...",
  "topOpportunity": "Agri-input shops lose 15-25% revenue...",
  "unitEconomicsPKR": {
    "initialInvestment": 200000,
    "projectedMonthlyRevenue": 310000,
    "estimatedMonthlyProfit": 68000
  },
  "plan30Days": ["Week 1: ...", "Week 2: ...", "Week 3: ...", "Week 4: ..."]
}
```

- `unitEconomicsPKR` is an **object** with three numeric PKR fields.
- `plan30Days` is always exactly 4 strings.
- Pass live stats from `getLiveStats()`: `generateBusinessPlan(goal, await getLiveStats())`.

## `src/services/dbService.js`

### `getShops() -> Promise<Shop[]>`

~300ms. Returns shops from Firestore, **or local seed data if Firestore is
unavailable/empty** — the UI works either way.

```json
[
  {
    "id": "shop-1",
    "name": "Mirza Agri Store",
    "town": "Peshawar",
    "lat": 34.0151,
    "lng": 71.5249,
    "phone": "923001234567",
    "inventory": [{ "product": "Propiconazole 250 EC", "name": "Propiconazole 250 EC", "qty": 12, "unitPrice": 1450 }],
    "udhaar": [{ "customer": "Muhammad Ramzan", "amountPKR": 42500, "phone": "923001112233", "status": "Pending" }]
  }
]
```

Every shop also carries a `shopId` alias of `id`, and every inventory item
carries both `product` (catalog name) and `name` (display name) — use whichever
your component already reads.

`phone` is digits-only with country code (`92…`) — feed straight into
`whatsappLink()`.

### `getShopsForProduct(productName: string) -> Promise<Shop[]>`

Same shop objects as `getShops()`, filtered to shops stocking `productName`
with `qty > 0`. Each shop gains a `match` field:

```json
{ "...shop fields...", "match": { "qty": 12, "unitPrice": 1450 } }
```

### `saveDiagnosis(d: object) -> Promise<{ ok, id, ...d }>`

Writes to Firestore `demand_signals`. **Never throws** — resolves with
`ok: true` on success, `ok: false` on failure. Check `result.ok` before
showing a success state.

### `saveBillScan(b: object) -> Promise<{ ok, id, ...b }>`

Updates the shop's `inventory` (qty += for matching items, new rows for unknown
products) and appends `b.udhaarEntry` to the shop's `udhaar` array (with `phone`
+ `status: "Pending"`). Uses `b.shopId` (or `b.shop.shopId`) or the first shop.
**Never throws** — check `result.ok`.

```js
await saveBillScan({
  shopId: shop.id,          // optional — defaults to first shop
  supplier: bill.supplier,
  items: bill.items,        // [{ name, qty, unitPrice }]
  udhaarEntry: bill.udhaarEntry,
  shopPhone: shop.phone,    // stored on the udhaar entry for wa.me
})
```

### `getLiveStats() -> Promise<{ diseasesCount, revenuePKR }>`

~300ms. `diseasesCount` = number of `demand_signals` docs; `revenuePKR` = sum of
catalog unit prices for diagnosed products. Falls back to `{ diseasesCount: 12,
revenuePKR: 45000 }` on error.

### `whatsappLink(phone: string, message: string) -> string`

Synchronous. Returns a ready `https://wa.me/92…?text=…` URL.

```js
whatsappLink(shop.phone, `Assalam-o-Alaikum! Is ${product} in stock?`)
// -> "https://wa.me/923001234567?text=Assalam-o-Alaikum!%20Is%20..."
```

## Sample-image fallbacks (demo safety)

If the uploaded `File`'s **name contains `"sample"`** (case-insensitive) and the
live Gemini call fails or times out, `diagnoseCrop`/`scanBill` return a cached
realistic response instead of throwing. Any other filename throws on failure.

To use the fallback path with Member 2's sample images:

```js
const res = await fetch('/samples/sample-leaf.jpg')   // from public/samples/
const blob = await res.blob()
const file = new File([blob], 'sample-leaf.jpg', { type: blob.type })
const diagnosis = await diagnoseCrop(file)            // falls back if Gemini is down
```

Suggested names: `sample-leaf.jpg`, `sample-bill.jpg`.

## Full loop snippet (Farmer → Dealer → Shopkeeper)

```js
import { diagnoseCrop } from '../services/aiService'
import { saveDiagnosis, getShopsForProduct, whatsappLink, saveBillScan, getLiveStats } from '../services/dbService'

// 1. Farmer uploads leaf photo
const diagnosis = await diagnoseCrop(leafFile)
await saveDiagnosis({ ...diagnosis, town: 'Peshawar' })   // fire-and-forget OK

// 2. Find dealers stocking the recommended product
const dealers = await getShopsForProduct(diagnosis.recommendedProduct)
// dealers[0].match.qty / .unitPrice for "in stock" badges

// 3. wa.me reorder/reminder button
const link = whatsappLink(dealers[0].phone, `Assalam-o-Alaikum! Kya ${diagnosis.recommendedProduct} maujood hai?`)

// 4. Shopkeeper scans a bill -> inventory + udhaar update
await saveBillScan({ shopId: dealers[0].id, supplier: bill.supplier, items: bill.items, udhaarEntry: bill.udhaarEntry, shopPhone: dealers[0].phone })

// 5. Founder dashboard stats
const stats = await getLiveStats()   // -> generateBusinessPlan(goal, stats)
```

## PRODUCT_CATALOG (`src/services/catalog.js`)

UI labels and seeded inventory must match these names exactly:

| name | targetDisease | priceRangePKR |
|---|---|---|
| Propiconazole 250 EC | Wheat leaf rust | PKR 1,200–1,800 |
| Azoxystrobin + Propiconazole | Wheat leaf rust / Tomato early blight | PKR 1,600–2,400 |
| Chlorothalonil 75 WP | Tomato early blight | PKR 900–1,400 |
| Mancozeb 75 WP | Maize leaf blight / Tomato late blight | PKR 800–1,300 |
| Emamectin Benzoate 5 SG | Maize stem borer / Tomato fruit borer | PKR 650–1,000 |
| Imidacloprid 70 WG | Tomato whitefly | PKR 700–1,100 |

## Known limits

- Gemini latency **5–15s** for image calls — always show a spinner/disabled state.
- Images are resized client-side to ≤1024px JPEG before upload.
- No auth — Firestore rules are open (hackathon demo only).
- `getShops()` silently falls back to seed data when Firestore is down — design
  UI to work with either source.
- Dev harness: `src/dev/GeminiTest.jsx` exercises all 3 AI functions (not routed).
