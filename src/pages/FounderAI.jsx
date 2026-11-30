import { useEffect, useMemo, useRef, useState } from "react";
import Spinner from "../components/Spinner";
import {
  createFallbackBusinessPlan,
  normalizeBusinessPlan,
} from "../services/businessPlan";
import { generateBusinessPlan } from "../services/aiService";
import { getLiveStats, getShops } from "../services/dbService";

const PRESETS = [
  "Grow monthly sales by 20%",
  "Reduce overdue customer credit",
  "Prepare for the wheat rust season",
];
const INITIAL_GOAL = PRESETS[0];
const EMPTY_STATS = { diseasesCount: 0, revenuePKR: 0 };

function safeNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function formatPKR(value) {
  return `PKR ${safeNumber(value).toLocaleString("en-PK")}`;
}

export default function FounderAI({ district }) {
  const [shops, setShops] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [marketLoaded, setMarketLoaded] = useState(false);
  const [marketWarning, setMarketWarning] = useState("");
  const [goal, setGoal] = useState(INITIAL_GOAL);
  const goalRef = useRef(INITIAL_GOAL);
  const [plan, setPlan] = useState(() =>
    createFallbackBusinessPlan(INITIAL_GOAL, {
      district,
      totalStockPKR: 0,
      diseasesCount: 0,
    }),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  useEffect(() => {
    let active = true;
    Promise.all([getShops(), getLiveStats()])
      .then(([shopData, liveStats]) => {
        if (!active) return;
        setShops(Array.isArray(shopData) ? shopData : []);
        setStats({
          diseasesCount: safeNumber(liveStats?.diseasesCount),
          revenuePKR: safeNumber(liveStats?.revenuePKR),
        });
      })
      .catch(() => {
        if (active) {
          setMarketWarning("Live market data is unavailable; showing a local district estimate.");
        }
      })
      .finally(() => {
        if (active) setMarketLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const market = useMemo(() => {
    const districtShops = shops.filter((shop) => shop.town === district);
    const stockValue = districtShops.reduce(
      (total, shop) =>
        total +
        (Array.isArray(shop.inventory) ? shop.inventory : []).reduce(
          (subtotal, item) =>
            subtotal + safeNumber(item.qty) * safeNumber(item.unitPrice),
          0,
        ),
      0,
    );
    const credit = districtShops.reduce(
      (total, shop) =>
        total +
        (Array.isArray(shop.udhaar) ? shop.udhaar : []).reduce(
          (subtotal, entry) =>
            subtotal +
            (entry.status === "Pending" ? safeNumber(entry.amountPKR) : 0),
          0,
        ),
      0,
    );
    return {
      stockValue: safeNumber(stockValue),
      credit: safeNumber(credit),
      shopCount: districtShops.length,
    };
  }, [district, shops]);

  const liveStats = useMemo(
    () => ({
      ...stats,
      district,
      totalStockPKR: market.stockValue,
      diseasesCount: safeNumber(stats.diseasesCount),
    }),
    [district, market.stockValue, stats],
  );

  useEffect(() => {
    if (!marketLoaded) return undefined;

    let active = true;
    const currentRequest = ++requestId.current;
    const currentGoal = goalRef.current.trim() || INITIAL_GOAL;
    const fallback = createFallbackBusinessPlan(currentGoal, liveStats);
    setPlan(fallback);
    setError("");
    setLoading(true);

    generateBusinessPlan(currentGoal, liveStats)
      .then((result) => {
        if (active && requestId.current === currentRequest) {
          setPlan(normalizeBusinessPlan(result, currentGoal, liveStats));
        }
      })
      .catch(() => {
        if (active && requestId.current === currentRequest) {
          setPlan(fallback);
          setError("Gemini is unavailable; showing a local district plan.");
        }
      })
      .finally(() => {
        if (active && requestId.current === currentRequest) setLoading(false);
      });

    return () => {
      active = false;
      if (requestId.current === currentRequest) requestId.current += 1;
    };
  }, [district, liveStats, marketLoaded]);

  async function handleGenerate(event, requestedGoal = goal) {
    event?.preventDefault();
    const nextGoal = String(requestedGoal || "").trim() || INITIAL_GOAL;
    goalRef.current = nextGoal;
    setGoal(nextGoal);

    const currentRequest = ++requestId.current;
    const fallback = createFallbackBusinessPlan(nextGoal, liveStats);
    setPlan(fallback);
    setError("");
    setLoading(true);

    try {
      const result = await generateBusinessPlan(nextGoal, liveStats);
      if (requestId.current === currentRequest) {
        setPlan(normalizeBusinessPlan(result, nextGoal, liveStats));
      }
    } catch {
      if (requestId.current === currentRequest) {
        setPlan(fallback);
        setError("Gemini is unavailable; showing a local district plan.");
      }
    } finally {
      if (requestId.current === currentRequest) setLoading(false);
    }
  }

  const displayPlan = useMemo(
    () => normalizeBusinessPlan(plan, goal, liveStats),
    [goal, liveStats, plan],
  );
  const displaySteps = displayPlan.plan30Days || displayPlan.steps || [];
  const unitEconomicsPKR = {
    initialInvestment: safeNumber(displayPlan.unitEconomicsPKR?.initialInvestment),
    projectedMonthlyRevenue: safeNumber(
      displayPlan.unitEconomicsPKR?.projectedMonthlyRevenue,
    ),
    estimatedMonthlyProfit: safeNumber(
      displayPlan.unitEconomicsPKR?.estimatedMonthlyProfit,
    ),
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="space-y-6">
        <header className="rounded-3xl border border-sage bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-3xl font-bold tracking-tight text-forest sm:text-4xl">
            Turn local signals into growth.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-deep/70">
            {district} market · Set a clear business goal and get a practical 30-day plan grounded in local shop activity.
          </p>
          <form onSubmit={handleGenerate} className="mt-6">
            <label htmlFor="business-goal" className="mb-2 block text-sm font-semibold text-forest">
              Your business goal
            </label>
            <textarea
              id="business-goal"
              value={goal}
              onChange={(event) => {
                goalRef.current = event.target.value;
                setGoal(event.target.value);
              }}
              placeholder="For example: grow sales while bringing overdue credit down."
              rows={3}
              className="w-full resize-y rounded-xl border border-sage bg-canvas px-4 py-3 text-sm text-deep outline-none placeholder:text-deep/45 focus:border-forest focus:ring-2 focus:ring-lime"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleGenerate(null, preset)}
                  className="min-h-10 rounded-full border border-sage px-3 py-2 text-xs font-semibold text-forest transition-colors hover:bg-sage/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest"
                >
                  {preset}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="mt-4 min-h-11 rounded-xl bg-lime px-5 py-2.5 text-sm font-bold text-forest transition-colors hover:bg-lime/80 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
            >
              Generate 30-Day Plan
            </button>
          </form>
        </header>

        {loading && <Spinner label="Building your local growth plan…" />}
        {marketWarning && (
          <p role="status" className="rounded-xl bg-sage/60 px-4 py-3 text-sm text-forest">
            {marketWarning}
          </p>
        )}
        {error && (
          <p role="status" className="rounded-xl bg-sage/60 px-4 py-3 text-sm text-forest">
            {error}
          </p>
        )}

        <section className="rounded-3xl border border-sage bg-white p-6 shadow-sm sm:p-8">
          <h3 className="text-xl font-bold text-forest">Your next 30 days · {district}</h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-deep/70">
            {displayPlan.topOpportunity}
          </p>
          <ol className="mt-6 divide-y divide-forest/10 border-y border-forest/10">
            {displaySteps.map((action, index) => (
              <li key={`${index}-${action}`} className="flex gap-5 py-4">
                <span className="w-9 shrink-0 font-mono text-sm font-semibold tabular-nums text-forest/55">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="text-[15px] leading-7 text-deep/85">{action}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-3xl bg-forest p-6 text-white shadow-sm">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-lime">Top opportunity</p>
            <h3 className="mt-3 text-lg font-bold">Move early on local demand</h3>
            <p className="mt-2 text-sm leading-6 text-white/80">{displayPlan.topOpportunity}</p>
          </section>
          <section className="rounded-3xl border border-sage bg-sage/55 p-6 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest/65">Unit economics · PKR</p>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-deep/70">Initial investment</dt><dd className="font-mono font-semibold tabular-nums text-forest">{formatPKR(unitEconomicsPKR.initialInvestment)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-deep/70">Projected monthly revenue</dt><dd className="font-mono font-semibold tabular-nums text-forest">{formatPKR(unitEconomicsPKR.projectedMonthlyRevenue)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-deep/70">Estimated monthly profit</dt><dd className="font-mono font-semibold tabular-nums text-forest">{formatPKR(unitEconomicsPKR.estimatedMonthlyProfit)}</dd></div>
            </dl>
            <p className="mt-4 border-t border-forest/10 pt-3 text-xs leading-5 text-deep/65">
              Forecast estimate only—not a guarantee. Validate costs, demand, and margins before investing.
            </p>
          </section>
        </div>
      </section>

      <aside className="h-fit overflow-hidden rounded-3xl border border-sage bg-sage/60 shadow-sm lg:sticky lg:top-28">
        <div className="border-b border-forest/10 px-5 py-4">
          <h2 className="text-lg font-bold text-forest">District demand pulse</h2>
          <p className="mt-0.5 text-xs text-deep/60">{district} · live snapshot from the shop network</p>
        </div>
        <dl className="divide-y divide-forest/10">
          {[
            { label: "Crop alerts", value: safeNumber(stats.diseasesCount).toLocaleString("en-US"), detail: "active signals" },
            { label: "Stock value", value: formatPKR(market.stockValue), detail: `${market.shopCount} shop${market.shopCount === 1 ? "" : "s"} tracked` },
            { label: "Pending udhaar", value: formatPKR(market.credit), detail: "awaiting collection" },
          ].map((metric) => (
            <div key={metric.label} className="flex items-baseline justify-between gap-3 px-5 py-3.5">
              <dt className="text-xs font-semibold text-deep/65">{metric.label}</dt>
              <dd className="text-right">
                <span className="font-mono text-base font-semibold tabular-nums text-forest">{metric.value}</span>
                <span className="ml-2 font-mono text-[10px] uppercase tracking-wide text-deep/45">{metric.detail}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="border-t border-forest/10 px-5 py-3 font-mono text-[11px] text-deep/55">
          Updated from district shop and alert data
        </p>
      </aside>
    </div>
  );
}
