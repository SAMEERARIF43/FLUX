# SmartGrow AI — 2-Minute Pitch

**Demo note:** The current repository is a mock-backed frontend prototype. The Firebase and Maps steps below describe the connected product flow; show them with a prepared demo or screen capture until those integrations are live.

## 0:00–0:30 — Member 2: KP problem and thesis

> "Across rural Khyber Pakhtunkhwa, three failures reinforce one another: farmers detect crop disease late; shopkeepers extend paper *udhaar* that leaks cash; and restocking is guesswork because local demand is invisible. SmartGrow connects those actors in one agri-commerce loop: a crop alert becomes a nearby-stock signal, a confirmed sale updates inventory, and founders see what the district actually needs."

## 0:30–1:25 — Member 1: Product walkthrough

> "Start with Farmer AI: scan a leaf. Gemini, through Firebase AI Logic, returns a likely diagnosis and severity in English and Urdu. Google Maps Platform shows a nearby dealer pin, and the farmer's location and crop alert become a demand signal in Firestore.
>
> Switch to Shopkeeper AI: scan a supplier bill. Gemini extracts the line items, but the shopkeeper reviews and edits them before confirming. Only then do inventory and the *udhaar* ledger update. Review the reminder, then open WhatsApp with the customer and message ready.
>
> Now Founder AI reads the same Firestore data to build a numbered 30-day plan and market pulse. Back to Farmer: the dealer pin reflects confirmed stock. One shared loop connects the three roles instead of leaving them in separate apps."

## 1:25–2:00 — Member 2: Economics, scale, and close

> "Our illustrative unit economics estimate PKR 200,000 initial investment, PKR 310,000 monthly revenue, and PKR 68,000 estimated monthly profit—not a guarantee, but a forecast to validate locally. We earn PKR 1,500 per shop each month for SaaS, PKR 20,000 per distributor each month for the marketplace, plus B2G and NGO partnerships. Firebase Firestore, Hosting, and AI Logic give us a serverless foundation that scales without managing app servers. We start with shopkeepers, bring farmers in free, and make local demand visible. SmartGrow grows the market, not just the crops."

## Likely judge questions

**How will SmartGrow work with low or intermittent connectivity?**  
AI diagnosis and fresh map results need a connection. The product should queue photos and pending changes locally, then sync when service returns; Firestore offline persistence can keep saved shop records available between connections.

**How do you prevent OCR errors from changing someone's books?**  
OCR is a draft, not an automatic write. The shopkeeper reviews and can edit every extracted line, quantity, price, and credit entry; only a confirmed review is saved.

**Can farmers rely on an AI crop diagnosis as treatment advice?**  
No. It is an early warning, not a definitive diagnosis or prescription. Farmers should confirm with a local dealer or agriculture extension officer before treatment.

**How will you onboard enough dealers for the map to be useful?**  
Start with shopkeepers, whose inventory and credit tools solve an immediate business need. Verify participating dealers and stock, then offer the farmer experience free so local demand brings more shops onto the network.
