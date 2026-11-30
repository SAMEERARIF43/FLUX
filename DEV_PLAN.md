# SmartGrow AI — 2-Dev / 4-Hour Hackathon Plan

## Review Notes (fix before starting)

1. **`firebase.js` is a shared dependency** — Member 1 must commit real Firebase config + `.env.example` in the first 15 min. Web config keys are not secret.
2. **Contract must include `dbService.js` signatures** — otherwise Member 2 invents names and you get an integration rewrite at 2:30:
   ```js
   export async function getShops()          // -> seeded shop array
   export async function saveDiagnosis(d)   // -> writes demand_signals
   export async function saveBillScan(b)    // -> writes inventory/udhaar
   export async function getLiveStats()     // -> { diseasesCount, revenuePKR }
   ```
3. **Google Maps key** — needs billing enabled + HTTP referrer restrictions. Have a fallback: if Maps fails, render a shop list with `wa.me`/`tel:` links so the demo never dies.
4. **Gemini image calls take 5–15s** — animated loading states + one-tap sample images. Decide SDK (Firebase AI Logic) vs REST now.
5. **Seed data needs `phone`** per shop for the `wa.me` reminder button.
6. **Shared `Spinner.jsx`** in the contract so Member 2 doesn't style 3 different loaders.

## File Ownership (zero merge conflicts)

| Role | Owns | Exclusive Files |
|---|---|---|
| Member 1 (AI, Firebase & Farmer) | Firebase setup, Firestore seed, all 3 Gemini calls, Farmer AI page, Dealer map, deploy | `src/firebase.js`, `src/services/aiService.js`, `src/services/dbService.js`, `src/pages/FarmerAI.jsx`, `src/components/DealerMap.jsx` |
| Member 2 (UI, Shopkeeper, Founder & Pitch) | Layout, Role Switcher, Shopkeeper + Founder pages, AssistantBar, samples, README/pitch | `src/App.jsx`, `src/components/Navbar.jsx`, `src/pages/ShopkeeperAI.jsx`, `src/pages/FounderAI.jsx`, `src/components/AssistantBar.jsx`, `public/samples/*`, `README.md` |

## Shared Contract — `src/services/aiService.js` (mock first, swap later)

```js
// 1. Farmer AI: File -> { crop, disease, severity, treatmentEn, treatmentUr, recommendedProduct }
export async function diagnoseCrop(imageFile) { ... }

// 2. Shopkeeper AI: File -> { supplier, items: [{ name, qty, unitPrice }], udhaarEntry: { customer, amountPKR } }
export async function scanBill(imageFile) { ... }

// 3. Founder AI: (goalText, liveStats) -> { summary, topOpportunity, unitEconomicsPKR, plan30Days: [] }
export async function generateBusinessPlan(goalText, liveStats) { ... }
```

## Checklist — Member 1 (AI, Firebase & Farmer)

- [ ] 0:00–0:20 Firebase project (Firestore + Hosting + AI Logic), Maps API key
- [ ] 0:20 Commit `firebase.js` + `.env.example` + mock `aiService.js`; push `feat/ai-farmer`
- [ ] 0:30 Seed Firestore: 5 agri-shops (name, town, lat/lng, phone, inventory, udhaar) — Peshawar/Charsadda/Mardan
- [ ] 0:30–1:30 Live Gemini calls for `diagnoseCrop`, `scanBill`, `generateBusinessPlan` (strict JSON schemas)
- [ ] 1:30–2:30 `FarmerAI.jsx` (upload, Try Sample Leaf, EN/UR card) → write `demand_signals`
- [ ] 1:30–2:30 `DealerMap.jsx` (pins for shops stocking recommended product; list fallback)
- [ ] 2:30 Wire `dbService.js`; fix schema/CORS edge cases
- [ ] 3:15 Deploy to Firebase Hosting (after merging Member 2's branch)
- [ ] 3:30 Verify live URL on mobile data; record 2-min backup video
- [ ] 3:45 Pitch 0:30–1:25: live demo, name Gemini/Firebase/Maps

## Checklist — Member 2 (UI, Shopkeeper, Founder & Pitch)

- [ ] 0:00–0:30 Clone, `npm i`, verify mocks run; branch `feat/ui-shop-founder`
- [ ] 0:30 Three sample images into `public/samples/` (diseased leaf, leaf, handwritten bill)
- [ ] 0:30–1:30 `App.jsx` mobile-first layout + 3-tab Role Switcher
- [ ] 0:30–1:30 `ShopkeeperAI.jsx`: bill upload, Try Sample Bill, inventory table, udhaar ledger, `wa.me` button
- [ ] 1:30–2:30 `FounderAI.jsx`: goal input, live stats, 30-day plan + PKR unit economics
- [ ] 1:30–2:30 Floating `AssistantBar.jsx` (UR/PS/EN; hide if buggy at 3:00)
- [ ] 1:45 Pull Member 1's real services; swap mocks for live calls
- [ ] 2:30–3:15 Polish, spinners on AI buttons, mobile check, rehearse 4-step loop (Leaf → Map → Bill → Plan)
- [ ] 3:15 Feature freeze
- [ ] 3:30 `README.md` (Problem, Ecosystem Loop, Google Stack, Business Model, Live URL) + pitch script
- [ ] 3:45 Pitch 0:00–0:30 story/problem, 1:25–2:00 business model + close; 2 rehearsals

## Implementation Plan

| Time | Member 1 | Member 2 |
|---|---|---|
| 0:00–0:30 | Firebase project + config commit; mock aiService pushed | Clone, samples, branches |
| 0:30–1:30 | Seed Firestore; live Gemini x3 | App shell + role switcher + ShopkeeperAI |
| 1:30–2:30 | FarmerAI + DealerMap + demand_signals | FounderAI + AssistantBar |
| 1:45 sync | Push services to main | Pull, wire real services |
| 2:30–3:15 | dbService integration, edge cases | Polish, demo rehearsal |
| 3:00 sync | End-to-end localhost test; hide buggy extras | Same |
| 3:15–4:00 | Deploy, mobile-data check, backup video | README + pitch + rehearsals |

## Mandatory Syncs

- **0:30** — repo live, Firebase keys work, separate branches (`feat/ai-farmer`, `feat/ui-shop-founder`)
- **1:45** — Member 1 pushes real `aiService.js`/`dbService.js` to main; Member 2 pulls
- **3:00** — localhost end-to-end; hide buggy secondary features, protect the 4-step loop
