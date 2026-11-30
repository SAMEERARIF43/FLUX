import { useState } from "react";
import AssistantBar from "./components/AssistantBar";
import Navbar from "./components/Navbar";
import FounderAI from "./pages/FounderAI";
import ShopkeeperAI from "./pages/ShopkeeperAI";

const TOWNS = ["Peshawar", "Charsadda", "Mardan"];

function FarmerPlaceholder() {
  return (
    <section className="rounded-3xl border border-sage bg-white p-8 text-center shadow-sm">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-forest/65">
        Farmer workspace
      </p>
      <h2 className="mt-2 text-2xl font-bold text-forest">Crop care, made local</h2>
      <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-deep/70">
        Crop diagnosis and nearby dealer recommendations will be available here soon.
      </p>
    </section>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState("farmer");
  const [district, setDistrict] = useState(TOWNS[0]);

  return (
    <div className="min-h-screen bg-canvas text-deep">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        district={district}
        setDistrict={setDistrict}
        districts={TOWNS}
      />

      <main className="mx-auto min-h-[calc(100vh-76px)] max-w-7xl px-4 pb-48 pt-7 sm:px-6 lg:px-8">
        {activeTab === "farmer" && <FarmerPlaceholder />}
        {activeTab === "shopkeeper" && <ShopkeeperAI district={district} />}
        {activeTab === "founder" && <FounderAI district={district} />}
      </main>

      <AssistantBar district={district} />
    </div>
  );
}
