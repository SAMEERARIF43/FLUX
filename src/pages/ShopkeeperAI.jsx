import { useEffect, useMemo, useState } from "react";
import Spinner from "../components/Spinner";
import { scanBill } from "../services/aiService";
import { getLiveStats, getShops, saveBillScan } from "../services/dbService";

const formatPKR = (amount) => `PKR ${Number(amount || 0).toLocaleString("en-PK")}`;

function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("92")) return digits;
  if (digits.startsWith("0")) return `92${digits.slice(1)}`;
  return `92${digits}`;
}

export default function ShopkeeperAI({ district }) {
  const [shops, setShops] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reviewDraft, setReviewDraft] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");
  const [reminder, setReminder] = useState(null);
  const [reminderText, setReminderText] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getShops(), getLiveStats()])
      .then(([shopData, liveStats]) => {
        if (!active) return;
        setShops(shopData);
        setStats(liveStats);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load shop data.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const activeShop = shops.find((shop) => shop.town === district);
  const inventoryValue = useMemo(
    () =>
      (activeShop?.inventory || []).reduce(
        (total, item) => total + Number(item.qty || 0) * Number(item.unitPrice || 0),
        0,
      ),
    [activeShop],
  );
  const pendingUdhaar = useMemo(
    () =>
      (activeShop?.udhaar || []).reduce(
        (total, entry) =>
          total + (entry.status === "Pending" ? Number(entry.amountPKR || 0) : 0),
        0,
      ),
    [activeShop],
  );

  async function runScan(file = null, isSample = false) {
    setLoading(true);
    setError("");
    setStatusMsg("");
    setReviewDraft(null);
    setReminder(null);
    try {
      const result = await scanBill(file);
      setReviewDraft({
        ...result,
        items: result.items.map((item) => ({ ...item })),
        udhaarEntry: result.udhaarEntry ? { ...result.udhaarEntry } : null,
      });
      setPreviewUrl(isSample ? "/samples/handwritten-bill.svg" : file ? URL.createObjectURL(file) : "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Bill scan failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function updateItem(index, field, value) {
    setReviewDraft((draft) => ({
      ...draft,
      items: draft.items.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: field === "name" ? value : Number(value) }
          : item,
      ),
    }));
  }

  async function saveReview(event) {
    event.preventDefault();
    if (!activeShop) {
      setError(`No shop is seeded for ${district}.`);
      return;
    }
    if (
      !reviewDraft.items.length ||
      reviewDraft.items.some(
        (item) =>
          !item.name.trim() ||
          !Number.isFinite(Number(item.qty)) ||
          Number(item.qty) <= 0 ||
          !Number.isFinite(Number(item.unitPrice)) ||
          Number(item.unitPrice) < 0,
      )
    ) {
      setError("Check each item name, quantity, and unit price before saving.");
      return;
    }
    if (
      reviewDraft.udhaarEntry &&
      (!Number.isFinite(Number(reviewDraft.udhaarEntry.amountPKR)) ||
        Number(reviewDraft.udhaarEntry.amountPKR) < 0)
    ) {
      setError("Enter a valid non-negative udhaar amount before saving.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const payload = {
        ...reviewDraft,
        shopId: activeShop.shopId,
        items: reviewDraft.items.map((item) => ({
          ...item,
          qty: Number(item.qty),
          unitPrice: Number(item.unitPrice),
        })),
        udhaarEntry: reviewDraft.udhaarEntry
          ? {
              ...reviewDraft.udhaarEntry,
              amountPKR: Number(reviewDraft.udhaarEntry.amountPKR),
              phone: normalizePhone(reviewDraft.udhaarEntry.phone),
            }
          : null,
      };
      const result = await saveBillScan(payload);
      if (!result.ok) throw new Error("The bill could not be saved.");
      const [updatedShops, updatedStats] = await Promise.all([getShops(), getLiveStats()]);
      setShops(updatedShops);
      setStats(updatedStats);
      setReviewDraft(null);
      setStatusMsg("Reviewed bill saved. Inventory and udhaar have been updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this bill.");
    } finally {
      setSaving(false);
    }
  }

  function prepareReminder(entry) {
    setReminder(entry);
    setReminderText(
      `Assalam-o-Alaikum ${entry.customer}, a gentle reminder from ${activeShop?.name} regarding your pending balance of ${formatPKR(entry.amountPKR)}.`,
    );
  }

  const reminderPhone = normalizePhone(reminder?.phone);
  const reminderLink = reminderPhone
    ? `https://wa.me/${reminderPhone}?text=${encodeURIComponent(reminderText)}`
    : "";
  const billTotal = (reviewDraft?.items || []).reduce(
    (total, item) => total + Number(item.qty || 0) * Number(item.unitPrice || 0),
    0,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-3xl border border-sage bg-white p-6 shadow-sm sm:flex-row sm:items-end">
        <div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-forest sm:text-3xl">
            {activeShop?.name || "Your shop, at a glance."}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-deep/70">
            {district} · Review supplier bills, keep stock current, and send thoughtful udhaar reminders.
          </p>
        </div>
        <div className="rounded-2xl bg-sage/60 px-4 py-3">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-deep/55">Shop ID</p>
          <p className="mt-1 font-mono text-sm font-semibold text-forest">{activeShop?.shopId || "—"}</p>
        </div>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      <section aria-label="Shop performance" className="overflow-hidden rounded-2xl border border-forest/10 bg-white">
        <dl className="grid divide-y divide-forest/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            { label: "Stock value", value: formatPKR(inventoryValue), detail: "current inventory" },
            { label: "Pending udhaar", value: formatPKR(pendingUdhaar), detail: "awaiting collection" },
            { label: "Crop alerts", value: stats?.diseasesCount ?? "—", detail: "local network" },
          ].map((metric) => (
            <div key={metric.label} className="px-5 py-4">
              <dt className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-deep/50">
                {metric.label}
              </dt>
              <dd className="mt-1.5 font-mono text-xl font-semibold tracking-tight text-forest">
                {metric.value}
              </dd>
              <dd className="mt-0.5 text-[11px] text-deep/50">{metric.detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <article className="rounded-3xl border border-sage bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-lg font-bold text-forest">Scan and review a bill</h3>
          <p className="mt-1 text-sm leading-5 text-deep/65">
            OCR results stay in review until you confirm them.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-forest px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-deep focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-lime">
              Upload bill photo
              <input
                type="file"
                accept="image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) runScan(file);
                  event.target.value = "";
                }}
                className="sr-only"
                aria-label="Upload bill photo"
              />
            </label>
            <button
              type="button"
              onClick={() => runScan(null, true)}
              disabled={loading || saving}
              className="min-h-11 rounded-xl border border-forest/20 bg-white px-4 py-2.5 text-sm font-bold text-forest transition-colors hover:bg-sage/60 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
            >
              Try Sample Bill
            </button>
          </div>

          {previewUrl && (
            <img
              src={previewUrl}
              alt={previewUrl.startsWith("blob:") ? "Uploaded bill preview" : "Sample supplier bill"}
              className="mt-4 max-h-40 w-full rounded-2xl border border-sage bg-canvas object-contain p-2"
            />
          )}
          {loading && <Spinner label="Reading bill details…" />}
          {statusMsg && (
            <p role="status" className="mt-4 rounded-xl bg-sage/65 px-3 py-2.5 text-sm font-medium text-forest">
              {statusMsg}
            </p>
          )}

          {reviewDraft && !loading && (
            <form onSubmit={saveReview} className="mt-5 overflow-hidden rounded-2xl border border-forest/15 bg-white">
              <div className="flex items-center justify-between border-b border-dashed border-forest/20 bg-canvas/70 px-4 py-2.5">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-forest/70">
                  Bill review · verify before saving
                </p>
                <p className="font-mono text-[11px] text-deep/50">{reviewDraft.supplier}</p>
              </div>
              <div className="space-y-4 p-4">
              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-deep/55" htmlFor="supplier-name">Supplier</label>
                <input
                  id="supplier-name"
                  value={reviewDraft.supplier}
                  onChange={(event) => setReviewDraft({ ...reviewDraft, supplier: event.target.value })}
                  className="min-h-10 w-full rounded-lg border border-sage bg-canvas px-3 font-mono text-sm text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime"
                />
              </div>
              <div className="space-y-3">
                {reviewDraft.items.map((item, index) => (
                  <fieldset key={`${item.name}-${index}`} className="grid gap-2 rounded-xl border border-sage/80 bg-canvas/50 p-3 sm:grid-cols-[minmax(0,1fr)_5.5rem_7.5rem]">
                    <legend className="sr-only">Bill item {index + 1}</legend>
                    <label className="text-xs font-semibold text-deep/65">
                      Product
                      <input value={item.name} onChange={(event) => updateItem(index, "name", event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-sage bg-white px-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                    </label>
                    <label className="text-xs font-semibold text-deep/65">
                      Qty
                      <input type="number" min="0.01" step="any" value={item.qty} onChange={(event) => updateItem(index, "qty", event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-sage bg-white px-2.5 font-mono text-sm tabular-nums text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                    </label>
                    <label className="text-xs font-semibold text-deep/65">
                      Unit PKR
                      <input type="number" min="0" step="any" value={item.unitPrice} onChange={(event) => updateItem(index, "unitPrice", event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-sage bg-white px-2.5 font-mono text-sm tabular-nums text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                    </label>
                  </fieldset>
                ))}
              </div>
              {reviewDraft.udhaarEntry && (
                <fieldset className="grid gap-2 rounded-xl border border-amber-200/70 bg-amber-50/50 p-3 sm:grid-cols-2">
                  <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-800">Udhaar entry · credit</legend>
                  <label className="text-xs font-semibold text-deep/65">
                    Customer
                    <input value={reviewDraft.udhaarEntry.customer} onChange={(event) => setReviewDraft({ ...reviewDraft, udhaarEntry: { ...reviewDraft.udhaarEntry, customer: event.target.value } })} className="mt-1 min-h-10 w-full rounded-lg border border-sage bg-white px-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                  </label>
                  <label className="text-xs font-semibold text-deep/65">
                    Amount PKR
                    <input type="number" min="0" step="any" value={reviewDraft.udhaarEntry.amountPKR} onChange={(event) => setReviewDraft({ ...reviewDraft, udhaarEntry: { ...reviewDraft.udhaarEntry, amountPKR: Number(event.target.value) } })} className="mt-1 min-h-10 w-full rounded-lg border border-sage bg-white px-2.5 font-mono text-sm tabular-nums text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                  </label>
                  <label className="text-xs font-semibold text-deep/65 sm:col-span-2">
                    Customer phone
                    <input type="tel" value={reviewDraft.udhaarEntry.phone} onChange={(event) => setReviewDraft({ ...reviewDraft, udhaarEntry: { ...reviewDraft.udhaarEntry, phone: event.target.value } })} className="mt-1 min-h-10 w-full rounded-lg border border-sage bg-white px-2.5 font-mono text-sm tabular-nums text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                  </label>
                </fieldset>
              )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-forest/20 bg-canvas/70 px-4 py-3">
                <p className="font-mono text-sm font-semibold text-forest">
                  Bill total · <span className="tabular-nums">{formatPKR(billTotal)}</span>
                </p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setReviewDraft(null)} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-deep/65 transition-colors hover:bg-sage/60">Cancel</button>
                  <button type="submit" disabled={saving} className="min-h-10 rounded-lg bg-lime px-4 text-sm font-bold text-forest transition-colors duration-200 hover:bg-lime/80 disabled:opacity-60">
                    {saving ? "Saving…" : "Confirm & save"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </article>

        <article className="overflow-hidden rounded-3xl border border-sage bg-white shadow-sm sm:rounded-2xl">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-forest/10 px-5 pb-4 pt-5 sm:px-6">
            <div>
              <h3 className="text-lg font-bold text-forest">Udhaar ledger</h3>
              <p className="mt-0.5 text-xs text-deep/55">Khata · credit outstanding</p>
            </div>
            <p className="rounded-full bg-sage/70 px-3 py-1 font-mono text-[11px] font-semibold text-forest">
              Pending · <span className="tabular-nums">{formatPKR(pendingUdhaar)}</span>
            </p>
          </div>
          <div className="divide-y divide-forest/10">
            {(activeShop?.udhaar || []).map((entry, index) => (
              <div key={`${entry.customer}-${index}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-forest">{entry.customer}</p>
                  <p className="mt-0.5 font-mono text-xs tabular-nums text-deep/60">
                    {formatPKR(entry.amountPKR)} · {entry.status || "Pending"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => prepareReminder(entry)}
                  className="min-h-10 shrink-0 rounded-lg border border-forest/15 bg-white px-3 font-mono text-[11px] font-semibold uppercase tracking-wide text-forest transition-colors duration-200 hover:bg-sage/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest"
                >
                  Remind
                </button>
              </div>
            ))}
            {!activeShop?.udhaar?.length && <p className="px-5 py-6 text-sm text-deep/60 sm:px-6">No udhaar entries for this shop yet.</p>}
          </div>

          {reminder && (
            <div className="mx-5 mb-5 mt-4 rounded-2xl border border-sage bg-sage/45 p-4 sm:mx-6">
              <h4 className="font-bold text-forest">WhatsApp reminder review</h4>
              <p className="mt-1 text-xs text-deep/65">To: {reminder.customer} · +{reminderPhone || "No valid phone number"}</p>
              <label htmlFor="reminder-message" className="sr-only">Edit WhatsApp reminder message</label>
              <textarea
                id="reminder-message"
                value={reminderText}
                onChange={(event) => setReminderText(event.target.value)}
                rows={3}
                className="mt-3 w-full rounded-xl border border-sage bg-white px-3 py-2.5 text-sm leading-5 text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime"
              />
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setReminder(null)} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-deep/65 hover:bg-white/70">Close</button>
                <a
                  href={reminderLink || undefined}
                  target="_blank"
                  rel="noreferrer"
                  aria-disabled={!reminderLink}
                  className={`inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-bold text-white ${reminderLink ? "bg-forest hover:bg-deep" : "cursor-not-allowed bg-deep/35"}`}
                >
                  Open WhatsApp
                </a>
              </div>
            </div>
          )}
        </article>
      </section>

      <section className="overflow-hidden rounded-3xl border border-sage bg-white shadow-sm sm:rounded-2xl">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-forest/10 px-5 pb-4 pt-5 sm:px-6">
          <div>
            <h3 className="text-lg font-bold text-forest">Live inventory</h3>
            <p className="mt-0.5 text-xs text-deep/55">{activeShop?.name || district} · updates after bill review is confirmed</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-forest/10 bg-canvas/60 font-mono text-[11px] uppercase tracking-[0.14em] text-deep/55">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold sm:px-6">Product</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Qty</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Unit price</th>
                <th scope="col" className="px-5 py-3 text-right font-semibold sm:px-6">Stock value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-forest/10">
              {(activeShop?.inventory || []).map((item) => (
                <tr key={item.name} className="transition-colors duration-200 hover:bg-canvas/50">
                  <th scope="row" className="px-5 py-3 font-semibold text-forest sm:px-6">{item.name}</th>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-deep/75">{Number(item.qty).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-deep/75">{formatPKR(item.unitPrice)}</td>
                  <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-forest sm:px-6">{formatPKR(item.qty * item.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!activeShop?.inventory?.length && <p className="px-5 py-6 text-sm text-deep/60 sm:px-6">No inventory items are available for this shop.</p>}
        </div>
      </section>
    </div>
  );
}
