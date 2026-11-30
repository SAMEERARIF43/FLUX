export default function Navbar({
  activeTab,
  setActiveTab,
  district,
  setDistrict,
  districts,
}) {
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