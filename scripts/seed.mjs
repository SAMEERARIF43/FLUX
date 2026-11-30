import { initializeApp } from 'firebase/app'
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore'
import { SEED_SHOPS } from '../src/services/seedData.js'

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
}

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error('Missing VITE_FIREBASE_* values. Create a .env file (see .env.example).')
  process.exit(1)
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

const SAMPLE_SIGNALS = [
  { crop: 'Wheat', disease: 'Leaf Rust', product: 'Propiconazole 250 EC', town: 'Peshawar' },
  { crop: 'Wheat', disease: 'Leaf Rust', product: 'Azoxystrobin + Propiconazole', town: 'Charsadda' },
  { crop: 'Wheat', disease: 'Powdery Mildew', product: 'Propiconazole 250 EC', town: 'Mardan' },
  { crop: 'Tomato', disease: 'Early Blight', product: 'Chlorothalonil 75 WP', town: 'Peshawar' },
  { crop: 'Tomato', disease: 'Early Blight', product: 'Azoxystrobin + Propiconazole', town: 'Charsadda' },
  { crop: 'Tomato', disease: 'Whitefly', product: 'Imidacloprid 70 WG', town: 'Mardan' },
  { crop: 'Maize', disease: 'Leaf Blight', product: 'Mancozeb 75 WP', town: 'Peshawar' },
  { crop: 'Maize', disease: 'Stem Borer', product: 'Emamectin Benzoate 5 SG', town: 'Charsadda' },
]

async function main() {
  for (const shop of SEED_SHOPS) {
    await setDoc(doc(db, 'shops', shop.id), shop)
    console.log(`seeded shop: ${shop.id} (${shop.name}, ${shop.town})`)
  }

  for (const signal of SAMPLE_SIGNALS) {
    await addDoc(collection(db, 'demand_signals'), {
      ...signal,
      createdAt: serverTimestamp(),
    })
    console.log(`seeded signal: ${signal.crop} / ${signal.disease}`)
  }

  console.log(`Done. ${SEED_SHOPS.length} shops, ${SAMPLE_SIGNALS.length} demand_signals.`)
  process.exit(0)
}

main().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
