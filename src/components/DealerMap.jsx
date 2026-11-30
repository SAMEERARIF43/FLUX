import { useEffect, useState } from "react";
import { getShops } from "../services/dbService";

const DISTRICTS = ["Peshawar", "Charsadda", "Mardan"];

function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("92")) return digits;
  if (digits.startsWith("0")) return `92${digits.slice(1)}`;
  return `92${digits}`;
}

function hasRecommendedStock(shop, recommendedProduct) {
  if (!recommendedProduct?.trim()) return false;
  const target = recommendedProduct.trim().toLocaleLowerCase();
  return shop.inventory.some(
    (item) =>
      Number(item.qty) > 0 &&
      String(item.name).toLocaleLowerCase().includes(target),
  );
}

// Project shop lat/lng onto the schematic board (KP southern corridor).
function boardPosition(shops, town, index) {
  const townShops = shops.filter((shop) => shop.town === town);
  const fallback = [
    { left: "16%", top: "34%" },
    { left: "55%", top: "24%" },
    { left: "44%", top: "66%" },
  ][index] || { left: "50%", top: "50%" };
  if (!townShops.length) return fallback;
  const lat = townShops.reduce((sum, s) => sum + Number(s.lat || 0), 0) / townShops.length;
  const lng = townShops.reduce((sum, s) => sum + Number(s.lng || 0), 0) / townShops.length;
  // Corridor bounds: lat 33.95–34.25, lng 71.40–72.10
  const x = 8 + ((lng - 71.4) / 0.7) * 84;
  const y = 88 - ((lat - 33.95) / 0.3) * 76;
  return {
    left: `${Math.min(92, Math.max(8, x))}%`,
    top: `${Math.min(88, Math.max(12, y))}%`,
  };
}

const GRID_LINES = Array.from({ length: 9 }, (_, i) => 40 + i * 65);

export default function DealerMap({ shops: shopsProp, recommendedProduct, district }) {
  const [fetchedShops, setFetchedShops] = useState(null);
  const [districtSelection, setDistrictSelection] = useState({
    sourceDistrict: district,
    selectedDistrict: district,
  });

  useEffect(() => {
    if (shopsProp) return undefined;
    let active = true;
    getShops()
      .then((data) => {
        if (active) setFetchedShops(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [shopsProp]);

  const shops = shopsProp ?? fetchedShops ?? [];
  const selectedDistrict =
    districtSelection.sourceDistrict === district
      ? districtSelection.selectedDistrict
      : district;
  const selectDistrict = (town) =>
    setDistrictSelection({ sourceDistrict: district, selectedDistrict: town });

  const districtShops = shops.filter((shop) => shop.town === selectedDistrict);
  const districtHasStock = districtShops.some((shop) =>
    hasRecommendedStock(shop, recommendedProduct),
  );

  return (
    <section className="overflow-hidden rounded-3xl border border-sage bg-white shadow-sm sm:rounded-2xl">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-forest/10 px-5 pb-4 pt-5 sm:px-6">
        <div>
          <h2 className="text-xl font-bold text-forest">Mandis &amp; verified dealers</h2>
          <p className="mt-1 text-sm text-deep/60">
            {recommendedProduct
              ? `Checking stock for ${recommendedProduct}`
              : "Select a district to browse local dealers"}
          </p>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-deep/45">
          KP corridor · {districtShops.length || "—"} dealer{districtShops.length === 1 ? "" : "s"}
        </p>
      </div>

      <div className="grid gap-0 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="border-b border-forest/10 p-5 lg:border-b-0 lg:border-r lg:p-6">
          <div className="relative min-h-72 overflow-hidden rounded-2xl border border-forest/15 bg-canvas">
            <svg
              aria-hidden="true"
              viewBox="0 0 600 360"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full text-forest"
            >
              {/* coordinate grid */}
              <g stroke="currentColor" strokeOpacity="0.08" strokeWidth="1">
                {GRID_LINES.map((x) => (
                  <line key={`v${x}`} x1={x} y1="0" x2={x} y2="360" />
                ))}
                {GRID_LINES.map((y) => (
                  <line key={`h${y}`} x1="0" y1={y} x2="600" y2={y} />
                ))}
              </g>
              {/* corridor roads */}
              <g fill="none" stroke="currentColor" strokeOpacity="0.22">
                <path
                  d="M92 98 C178 65 204 172 295 142 S418 82 505 125 M295 142 C300 200 390 229 438 250"
                  strokeWidth="2.5"
                  strokeDasharray="7 8"
                />
                <path
                  d="M70 52 C190 18 287 37 376 27 M116 282 C243 242 338 291 524 270"
                  strokeWidth="1.5"
                />
              </g>
              {/* graticule labels */}
              <g fill="currentColor" fillOpacity="0.4" fontFamily="JetBrains Mono, monospace" fontSize="9">
                <text x="8" y="18">34.20°N</text>
                <text x="8" y="352">33.95°N</text>
                <text x="596" y="18" textAnchor="end">71.40°E</text>
                <text x="596" y="352" textAnchor="end">72.10°E</text>
              </g>
            </svg>
            <p className="absolute left-4 top-4 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-forest/50">
              Field board · not to scale
            </p>
            {DISTRICTS.map((town, index) => {
              const isSelected = selectedDistrict === town;
              const hasStock = shops
                .filter((shop) => shop.town === town)
                .some((shop) => hasRecommendedStock(shop, recommendedProduct));
              const pos = boardPosition(shops, town, index);
              return (
                <button
                  key={town}
                  type="button"
                  style={pos}
                  onClick={() => selectDistrict(town)}
                  aria-pressed={isSelected}
                  className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 rounded-xl p-1.5 text-center transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${
                    isSelected ? "z-10 scale-105" : "hover:scale-105"
                  }`}
                >
                  <span
                    className={`grid h-10 w-10 place-items-center rounded-full border-[3px] shadow-md transition-colors duration-200 ${
                      hasStock
                        ? "border-lime bg-forest text-lime"
                        : "border-white bg-deep/60 text-white/80"
                    }`}
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                      <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" stroke="currentColor" strokeWidth="2" />
                      <circle cx="12" cy="10" r="2.3" fill="currentColor" />
                    </svg>
                  </span>
                  <span className="rounded-md bg-white/95 px-2 py-0.5 font-mono text-[10px] font-semibold text-forest shadow-sm">
                    {town}
                  </span>
                </button>
              );
            })}
            <div className="absolute bottom-3 left-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-white/95 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-forest shadow-sm">
                <span className="h-2 w-2 rounded-full bg-forest ring-2 ring-lime" /> In stock
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-white/95 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-deep/60 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-deep/40" /> Call to confirm
              </span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2" aria-label="Choose district">
            {DISTRICTS.map((town) => (
              <button
                key={town}
                type="button"
                onClick={() => selectDistrict(town)}
                aria-pressed={selectedDistrict === town}
                className={`min-h-10 rounded-lg px-3 font-mono text-[11px] font-semibold uppercase tracking-wide transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest ${
                  selectedDistrict === town
                    ? "bg-forest text-white"
                    : "border border-sage bg-white text-deep/65 hover:bg-sage/60"
                }`}
              >
                {town}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 lg:p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-bold text-forest">{selectedDistrict} dealers</h3>
            <span
              className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                districtHasStock ? "bg-forest text-white" : "border border-deep/10 bg-white text-deep/55"
              }`}
            >
              {districtHasStock ? "In stock" : "Call to confirm"}
            </span>
          </div>
          <div className="mt-3 divide-y divide-forest/10">
            {districtShops.map((shop) => {
              const inStock = hasRecommendedStock(shop, recommendedProduct);
              const phone = normalizePhone(shop.phone);
              return (
                <article key={shop.shopId} className="py-4 first:pt-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-forest">{shop.name}</h4>
                      <p className="mt-1 font-mono text-[11px] tabular-nums text-deep/55">
                        {shop.lat.toFixed(4)}°N, {shop.lng.toFixed(4)}°E · {shop.town}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                        inStock
                          ? "bg-forest text-lime"
                          : "border border-deep/10 bg-white text-deep/55"
                      }`}
                    >
                      {inStock ? "In stock" : "Confirm"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-deep/65">
                    {inStock
                      ? `${recommendedProduct} listed in inventory.`
                      : "Availability may change; call before travelling."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a
                      href={phone ? `https://wa.me/${phone}` : undefined}
                      target="_blank"
                      rel="noreferrer"
                      aria-disabled={!phone}
                      className={`inline-flex min-h-10 items-center rounded-lg px-3 font-mono text-[11px] font-semibold uppercase tracking-wide ${
                        phone
                          ? "bg-forest text-white transition-colors duration-200 hover:bg-deep"
                          : "pointer-events-none bg-deep/10 text-deep/40"
                      }`}
                    >
                      WhatsApp
                    </a>
                    <a
                      href={phone ? `tel:+${phone}` : undefined}
                      aria-disabled={!phone}
                      className={`inline-flex min-h-10 items-center rounded-lg border px-3 font-mono text-[11px] font-semibold uppercase tracking-wide ${
                        phone
                          ? "border-sage bg-white text-forest transition-colors duration-200 hover:bg-sage/50"
                          : "pointer-events-none border-deep/10 bg-white text-deep/40"
                      }`}
                    >
                      Call
                    </a>
                  </div>
                </article>
              );
            })}
            {!districtShops.length && (
              <p className="py-6 text-sm text-deep/60">
                No dealer information is available for {selectedDistrict} yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
