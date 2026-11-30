import { useState } from "react";
import AssistantBar from "./components/AssistantBar";
import FarmerAI from "./pages/FarmerAI";
import Navbar from "./components/Navbar";
import FounderAI from "./pages/FounderAI";
import ShopkeeperAI from "./pages/ShopkeeperAI";

const TOWNS = ["Peshawar", "Charsadda", "Mardan"];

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
        {activeTab === "farmer" && <FarmerAI district={district} />}
        {activeTab === "shopkeeper" && <ShopkeeperAI district={district} />}
        {activeTab === "founder" && <FounderAI district={district} />}
      </main>

      <AssistantBar district={district} />
    </div>
  );
}
