# SmartGrow AI — Connected Agri-Commerce Operating System

SmartGrow AI is a connected operating system for rural agri-commerce in Khyber Pakhtunkhwa, Pakistan. It links farmers, agri-input shopkeepers, and distributors into one shared data loop powered by Google AI and Firebase — turning isolated village transactions into a live demand-and-supply network.

> **Prototype status:** This repository currently runs as a frontend proof of concept with in-memory mock services. The Firestore, Firebase AI Logic, and Google Maps integrations below describe the connected product architecture; they are not configured in this local demo yet.

## Problem

Rural KP agriculture leaks value at three points:

- **Late disease detection** — crop diseases like wheat stripe rust are spotted days or weeks after they should be, when yield loss is already locked in.
- **Cash-flow leakage from paper *udhaar* books** — shopkeepers lend on credit with no record beyond a notebook; balances are forgotten, disputed, or never collected.
- **Blind restocking** — shops guess what to reorder, while farmers' actual needs sit invisible in separate villages.

## How the modules connect

In the connected product, the three AI workspaces share one live Firestore data loop:

```
Farmer AI  ──demand signals──▶  Shopkeeper AI  ──inventory & credit──▶  Founder AI
   ▲                                                              │
   └──────────── live stock updates ◀── expansion intelligence ◀──┘
```

1. **Farmer AI** — a farmer photographs a leaf. Gemini diagnoses the likely disease (in English and Urdu) and writes a `demand_signals` record: which product may be needed, where, and how urgently.
2. **Shopkeeper AI** — the nearest shopkeeper sees that demand on a Google Maps-powered dealer map, scans supplier bills with OCR, reviews the extracted fields, then confirms inventory and *udhaar* changes to Firestore.
3. **Founder AI** — reads the same demand signals, inventory, and udhaar ledger to create a 30-day plan: where to expand, what to stock, and estimated unit economics in PKR.

The shared collections make the loop live: a confirmed stock update can change what a farmer sees, while aggregated district demand informs a founder's next plan. In the current prototype, these flows use local mock services instead of Firestore.

## Google Technology Stack

- **Gemini API / Firebase AI Logic** — multimodal leaf diagnosis and handwritten-bill OCR, callable from the client through Firebase AI Logic.
- **Firebase Firestore & Hosting** — the shared four-collection data model, real-time sync across all three workspaces, and static hosting for this app.
- **Google Maps Platform** — dealer discovery and "nearest shop with stock" routing for farmers.

## Data model

Four Firestore collections carry the whole loop:

| Collection | Purpose |
|---|---|
| `shops` | Shop profiles: name, town, location, phone, subscription tier |
| `inventory` | Stock levels and unit prices per shop, updated by bill OCR |
| `udhaar_ledger` | Credit entries: customer, amount PKR, phone, status |
| `demand_signals` | Farmer-side disease/product demand with geo-tag and urgency |

## Business model

- **Shopkeeper SaaS — PKR 1,500/month** per shop: bill OCR, live inventory, udhaar ledger, WhatsApp reminders.
- **Distributor Marketplace — PKR 20,000/month**: verified dealer placement on the Farmer AI map plus demand-signal analytics.
- **B2G / NGO partnerships**: provincial agriculture departments and development programs license the demand-signal layer for regional crop-health surveillance.

## Quick start

```bash
npm install
npm run dev
```

The demo runs fully offline against mock services — no keys required. To connect the live Google stack, create a `.env` in the project root:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_GOOGLE_MAPS_API_KEY=...
```

For a connected deployment, create a Firebase project, enable Firestore and Firebase AI Logic, restrict the Google Maps browser key to your deployment domains, and configure Firebase Hosting. Replace the mock implementations in `src/services/aiService.js` and `src/services/dbService.js` with Firebase/Gemini implementations. Use Firebase AI Logic rather than exposing a standalone Gemini secret in browser code; Firebase client configuration values are identifiers, not authorization secrets.

## Current demo

- **Farmer tab** → placeholder workspace; leaf diagnosis and dealer-map integrations are part of the connected product plan.
- **Shopkeeper tab** → choose "Try Sample Bill" → edit the extracted invoice → confirm → update the local mock inventory and udhaar ledger → review a WhatsApp reminder.
- **Founder tab** → enter a goal → generate a 30-day plan from mock market stats.

The sample bill is served locally from `public/samples/`, so the shopkeeper flow does not need external sample URLs.
