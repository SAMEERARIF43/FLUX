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

export default function DealerMap({ shops: shopsProp, recommendedProduct, district }) {
  const [fetchedShops, setFetchedShops] = useState(null);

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
  const [districtSelection, setDistrictSelection] = useState({
    sourceDistrict: district,
    selectedDistrict: district,
  });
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
    <section className="rounded-3xl border border-sage bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest/60">
            Nearby agri-input shops
          </p>
          <h2 className="mt-2 text-xl font-bold text-forest">Find a local dealer</h2>
        </div>
        <p className="text-xs text-deep/60">
          {recommendedProduct
            ? `Checking stock for ${recommendedProduct}`
            : "Select a district to browse local dealers"}
        </p>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div>
          <div className="relative min-h-72 overflow-hidden rounded-2xl border border-sage bg-canvas">
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-50"
              style={{
                backgroundImage:
                  "radial-gradient(#9dbb92 0.8px, transparent 0.8px)",
                backgroundSize: "18px 18px",
              }}
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 600 320"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full text-forest/25"
            >
              <path
                d="M92 98 C178 65 204 172 295 142 S418 82 505 125 M295 142 C300 200 390 229 438 250"
                fill="none"
                stroke="currentColor"
                strokeDasharray="7 8"
                strokeWidth="3"
              />
              <path
                d="M70 52 C190 18 287 37 376 27 M116 282 C243 242 338 291 524 270"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
            <p className="absolute left-4 top-4 text-[10px] font-bold uppercase tracking-[0.2em] text-forest/50">
              KP dealer network · schematic
            </p>
            {DISTRICTS.map((town, index) => {
              const isSelected = selectedDistrict === town;
              const hasStock = shops
                .filter((shop) => shop.town === town)
                .some((shop) => hasRecommendedStock(shop, recommendedProduct));
              const positions = [
                { left: "14%", top: "30%" },
                { left: "57%", top: "22%" },
                { left: "42%", top: "63%" },
              ];
              return (
                <button
                  key={town}
                  type="button"
                  style={positions[index]}
                  onClick={() => selectDistrict(town)}
                  aria-pressed={isSelected}
                  className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 rounded-xl p-1.5 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${
                    isSelected ? "z-10 scale-105" : "hover:scale-105"
                  }`}
                >
                  <span
                    className={`grid h-10 w-10 place-items-center rounded-full border-[3px] border-white shadow-md ${
                      hasStock ? "bg-forest text-lime" : "bg-deep/65 text-white"
                    }`}
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                      <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" stroke="currentColor" strokeWidth="2" />
                      <circle cx="12" cy="10" r="2.3" fill="currentColor" />
                    </svg>
                  </span>
                  <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-forest shadow-sm">
                    {town}
                  </span>
                </button>
              );
            })}
            <div className="absolute bottom-3 left-3 flex flex-wrap gap-2 text-[10px] font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1.5 text-forest shadow-sm">
                <span className="h-2 w-2 rounded-full bg-forest" /> In stock
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1.5 text-deep/65 shadow-sm">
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
                className={`min-h-10 rounded-full px-3 text-xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest ${
                  selectedDistrict === town
                    ? "bg-lime text-forest"
                    : "border border-sage bg-white text-deep/65 hover:bg-sage/60"
                }`}
              >
                {town}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-bold text-forest">{selectedDistrict} dealers</h3>
            <span className="rounded-full bg-sage/70 px-2.5 py-1 text-[11px] font-bold text-forest">
              {districtHasStock ? "Stock found" : "Call to confirm"}
            </span>
          </div>
          {districtShops.map((shop) => {
            const inStock = hasRecommendedStock(shop, recommendedProduct);
            const phone = normalizePhone(shop.phone);
            return (
              <article
                key={shop.shopId}
                className="rounded-2xl border border-sage bg-canvas p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-forest">{shop.name}</h4>
                    <p className="mt-1 text-xs text-deep/60">
                      {shop.town} · {shop.lat.toFixed(4)}, {shop.lng.toFixed(4)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      inStock
                        ? "bg-forest text-white"
                        : "border border-deep/10 bg-white text-deep/60"
                    }`}
                  >
                    {inStock ? "In stock" : "Call to confirm"}
                  </span>
                </div>
                <p className="mt-3 text-xs leading-5 text-deep/65">
                  {inStock
                    ? `${recommendedProduct} is listed in this shop's inventory.`
                    : "Availability may change; contact the shop before travelling."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={phone ? `https://wa.me/${phone}` : undefined}
                    target="_blank"
                    rel="noreferrer"
                    aria-disabled={!phone}
                    className={`inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-bold ${
                      phone
                        ? "bg-forest text-white hover:bg-deep"
                        : "pointer-events-none bg-deep/10 text-deep/40"
                    }`}
                  >
                    WhatsApp dealer
                  </a>
                  <a
                    href={phone ? `tel:+${phone}` : undefined}
                    aria-disabled={!phone}
                    className={`inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-bold ${
                      phone
                        ? "border-sage bg-white text-forest hover:bg-sage/50"
                        : "pointer-events-none border-deep/10 bg-white text-deep/40"
                    }`}
                  >
                    Call dealer
                  </a>
                </div>
              </article>
            );
          })}
          {!districtShops.length && (
            <p className="rounded-2xl border border-dashed border-sage p-5 text-sm text-deep/60">
              No dealer information is available for {selectedDistrict} yet.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
