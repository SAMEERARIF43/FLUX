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
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest/60">Shopkeeper workspace · {district}</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-forest sm:text-3xl">
            Your shop, at a glance.
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-deep/70">
            Review supplier bills, keep stock current, and send thoughtful udhaar reminders.
          </p>
        </div>
        <div className="rounded-2xl bg-sage/60 px-4 py-3">
          <p className="text-xs font-semibold text-deep/60">Selected shop</p>
          <p className="mt-1 font-bold text-forest">{activeShop?.name || "Loading shop…"}</p>
        </div>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      <section aria-label="Shop performance" className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total stock value", value: formatPKR(inventoryValue), detail: "Based on current inventory" },
          { label: "Pending udhaar", value: formatPKR(pendingUdhaar), detail: "Awaiting collection" },
          { label: "Active crop alerts", value: stats?.diseasesCount ?? "—", detail: "Across the local network" },
        ].map((metric) => (
          <article key={metric.label} className="rounded-2xl border border-sage bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-deep/65">{metric.label}</p>
            <p className="mt-3 text-2xl font-bold tracking-tight text-forest">{metric.value}</p>
            <p className="mt-1 text-xs text-deep/55">{metric.detail}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <article className="rounded-3xl border border-sage bg-white p-5 shadow-sm sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest/60">01 · Supplier invoice</p>
          <h3 className="mt-2 text-lg font-bold text-forest">Scan and review a bill</h3>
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
            <form onSubmit={saveReview} className="mt-5 space-y-4 rounded-2xl border border-sage bg-canvas p-4">
              <div>
                <h4 className="font-bold text-forest">Review extracted details</h4>
                <label className="mt-3 block text-xs font-semibold text-deep/65" htmlFor="supplier-name">Supplier</label>
                <input
                  id="supplier-name"
                  value={reviewDraft.supplier}
                  onChange={(event) => setReviewDraft({ ...reviewDraft, supplier: event.target.value })}
                  className="mt-1 min-h-10 w-full rounded-lg border border-sage bg-white px-3 text-sm text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime"
                />
              </div>
              <div className="space-y-3">
                {reviewDraft.items.map((item, index) => (
                  <fieldset key={`${item.name}-${index}`} className="grid gap-2 rounded-xl border border-sage bg-white p-3 sm:grid-cols-[minmax(0,1fr)_90px_120px]">
                    <legend className="sr-only">Bill item {index + 1}</legend>
                    <label className="text-xs font-semibold text-deep/65">
                      Product
                      <input value={item.name} onChange={(event) => updateItem(index, "name", event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-sage px-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                    </label>
                    <label className="text-xs font-semibold text-deep/65">
                      Qty
                      <input type="number" min="0.01" step="any" value={item.qty} onChange={(event) => updateItem(index, "qty", event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-sage px-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                    </label>
                    <label className="text-xs font-semibold text-deep/65">
                      Unit PKR
                      <input type="number" min="0" step="any" value={item.unitPrice} onChange={(event) => updateItem(index, "unitPrice", event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-sage px-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                    </label>
                  </fieldset>
                ))}
              </div>
              {reviewDraft.udhaarEntry && (
                <fieldset className="grid gap-2 rounded-xl border border-sage bg-white p-3 sm:grid-cols-2">
                  <legend className="px-1 text-xs font-bold text-forest">Udhaar entry (optional)</legend>
                  <label className="text-xs font-semibold text-deep/65">
                    Customer
                    <input value={reviewDraft.udhaarEntry.customer} onChange={(event) => setReviewDraft({ ...reviewDraft, udhaarEntry: { ...reviewDraft.udhaarEntry, customer: event.target.value } })} className="mt-1 min-h-10 w-full rounded-lg border border-sage px-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                  </label>
                  <label className="text-xs font-semibold text-deep/65">
                    Amount PKR
                    <input type="number" min="0" step="any" value={reviewDraft.udhaarEntry.amountPKR} onChange={(event) => setReviewDraft({ ...reviewDraft, udhaarEntry: { ...reviewDraft.udhaarEntry, amountPKR: Number(event.target.value) } })} className="mt-1 min-h-10 w-full rounded-lg border border-sage px-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                  </label>
                  <label className="text-xs font-semibold text-deep/65 sm:col-span-2">
                    Customer phone
                    <input type="tel" value={reviewDraft.udhaarEntry.phone} onChange={(event) => setReviewDraft({ ...reviewDraft, udhaarEntry: { ...reviewDraft.udhaarEntry, phone: event.target.value } })} className="mt-1 min-h-10 w-full rounded-lg border border-sage px-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-2 focus:ring-lime" />
                  </label>
                </fieldset>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sage pt-3">
                <p className="text-sm font-semibold text-forest">Bill total: {formatPKR(billTotal)}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setReviewDraft(null)} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-deep/65 hover:bg-sage/60">Cancel</button>
                  <button type="submit" disabled={saving} className="min-h-10 rounded-lg bg-lime px-4 text-sm font-bold text-forest hover:bg-lime/80 disabled:opacity-60">
                    {saving ? "Saving…" : "Confirm & save"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </article>

        <article className="rounded-3xl border border-sage bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest/60">02 · Customer credit</p>
              <h3 className="mt-2 text-lg font-bold text-forest">Udhaar ledger</h3>
            </div>
            <p className="rounded-full bg-sage/65 px-3 py-1.5 text-xs font-bold text-forest">
              Pending · {formatPKR(pendingUdhaar)}
            </p>
          </div>
          <div className="mt-4 space-y-3">
            {(activeShop?.udhaar || []).map((entry, index) => (
              <div key={`${entry.customer}-${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sage bg-canvas p-3">
                <div>
                  <p className="font-semibold text-forest">{entry.customer}</p>
                  <p className="mt-0.5 text-sm text-deep/65">{formatPKR(entry.amountPKR)} · {entry.status || "Pending"}</p>
                </div>
                <button
                  type="button"
                  onClick={() => prepareReminder(entry)}
                  className="min-h-10 rounded-lg border border-forest/15 bg-white px-3 text-xs font-bold text-forest transition-colors hover:bg-sage focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest"
                >
                  Review reminder
                </button>
              </div>
            ))}
            {!activeShop?.udhaar?.length && <p className="rounded-xl bg-canvas px-4 py-5 text-sm text-deep/60">No udhaar entries for this shop yet.</p>}
          </div>

          {reminder && (
            <div className="mt-4 rounded-2xl border border-sage bg-sage/45 p-4">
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

      <section className="rounded-3xl border border-sage bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest/60">03 · Current stock</p>
            <h3 className="mt-2 text-lg font-bold text-forest">Live inventory · {activeShop?.name || district}</h3>
          </div>
          <p className="text-xs font-semibold text-deep/55">Changes appear after bill review is confirmed.</p>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-sage text-xs uppercase tracking-wide text-deep/55">
              <tr>
                <th scope="col" className="py-3 pr-4">Product</th>
                <th scope="col" className="py-3 pr-4">Stock qty</th>
                <th scope="col" className="py-3 pr-4">Unit price</th>
                <th scope="col" className="py-3 text-right">Stock value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage/70">
              {(activeShop?.inventory || []).map((item) => (
                <tr key={item.name}>
                  <th scope="row" className="py-3 pr-4 font-semibold text-forest">{item.name}</th>
                  <td className="py-3 pr-4 text-deep/75">{Number(item.qty).toLocaleString()}</td>
                  <td className="py-3 pr-4 text-deep/75">{formatPKR(item.unitPrice)}</td>
                  <td className="py-3 text-right font-semibold text-forest">{formatPKR(item.qty * item.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!activeShop?.inventory?.length && <p className="py-5 text-sm text-deep/60">No inventory items are available for this shop.</p>}
        </div>
      </section>
    </div>
  );
}
