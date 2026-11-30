import { useEffect, useState } from "react";

const THEME_KEY = "smartgrow-theme";

function initialDark() {
  if (typeof document === "undefined") return false;
  const stored = localStorage.getItem(THEME_KEY);
  if (stored) return stored === "dark";
  return matchMedia("(prefers-color-scheme: dark)").matches;
}

export default function Navbar({
  activeTab,
  setActiveTab,
  district,
  setDistrict,
  districts,
}) {
  const [dark, setDark] = useState(initialDark);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  }, [dark]);

  const tabs = [
    { id: "farmer", label: "Farmer" },
    { id: "shopkeeper", label: "Shopkeeper" },
    { id: "founder", label: "Founder" },
  ];

  return (
    <header className="sticky top-0 z-20 border-b border-sage bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest font-mono text-sm font-semibold tracking-wide text-lime">
            SG
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight text-forest">
              SmartGrow AI
            </h1>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-deep/55">Agri-Commerce OS · KP</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:justify-end">
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-sage bg-white px-3 text-xs font-semibold text-deep/65">
            <span>District</span>
            <select
              value={district}
              onChange={(event) => setDistrict(event.target.value)}
              className="min-w-28 bg-transparent text-sm font-semibold text-forest outline-none focus-visible:ring-2 focus-visible:ring-lime"
              aria-label="Select district"
            >
              {districts.map((town) => (
                <option key={town} value={town}>{town}</option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setDark((value) => !value)}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            aria-pressed={dark}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-sage bg-white text-forest transition-colors duration-200 hover:bg-sage/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            {dark ? (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5 5l1.7 1.7M17.3 17.3 19 19M19 5l-1.7 1.7M6.7 17.3 5 19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>

          <nav
            aria-label="Choose your role"
            className="grid grid-cols-3 gap-1 rounded-xl border border-sage bg-white p-1"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={activeTab === tab.id}
                className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${
                  activeTab === tab.id
                    ? "bg-lime text-forest shadow-sm"
                    : "text-deep/65 hover:bg-sage/60 hover:text-forest"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}