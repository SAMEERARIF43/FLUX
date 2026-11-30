import { useEffect, useState } from "react";
import DealerMap from "../components/DealerMap";
import Spinner from "../components/Spinner";
import { diagnoseCrop } from "../services/aiService";
import { getShops, saveDiagnosis } from "../services/dbService";

function errorMessage(cause, fallback) {
  return cause instanceof Error ? cause.message : fallback;
}

export default function FarmerAI({ district }) {
  const [shops, setShops] = useState([]);
  const [diagnosis, setDiagnosis] = useState(null);
  const [language, setLanguage] = useState("EN");
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [signalSaved, setSignalSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getShops()
      .then((data) => {
        if (active) setShops(data);
      })
      .catch((cause) => {
        if (active) setError(errorMessage(cause, "Could not load local dealer information."));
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

  async function runDiagnosis(imageFile, imagePreview) {
    setDiagnosis(null);
    setSignalSaved(false);
    setError("");
    setLanguage("EN");
    setPreviewUrl(imagePreview);
    setLoading(true);

    try {
      const result = await diagnoseCrop(imageFile);
      setDiagnosis(result);
      try {
        const saved = await saveDiagnosis(result);
        if (!saved.ok) throw new Error("The local signal was not accepted.");
        setSignalSaved(true);
      } catch (cause) {
        setError(
          `Diagnosis is ready, but the local demand signal could not be saved: ${errorMessage(cause, "please try again.")}`,
        );
      }
    } catch (cause) {
      setError(errorMessage(cause, "Could not analyze this image. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  function handleFile(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file to scan the crop leaf.");
      return;
    }
    runDiagnosis(file, URL.createObjectURL(file));
  }

  function handleDrop(event) {
    event.preventDefault();
    handleFile(event.dataTransfer.files?.[0]);
  }

  const treatment = language === "UR" ? diagnosis?.treatmentUr : diagnosis?.treatmentEn;
  const severityClass =
    diagnosis?.severity?.toLowerCase() === "high"
      ? "bg-amber-100 text-amber-900"
      : diagnosis?.severity?.toLowerCase() === "low"
        ? "bg-sage text-forest"
        : "bg-lime/50 text-forest";

  return (
    <div className="space-y-6">
      <header className="overflow-hidden rounded-3xl border border-sage bg-white shadow-sm">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest/60">
              Farmer workspace · {district}
            </p>
            <h1 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight text-forest sm:text-4xl">
              A clearer first step for healthier crops.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-deep/70">
              Photograph a wheat leaf to get an early disease assessment and find nearby dealers who may carry the recommended product.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-sage/55 px-4 py-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest text-lime" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                <path d="M20 4C11 4 5 7 5 14c0 3 2 5 5 5 7 0 10-6 10-15Z" stroke="currentColor" strokeWidth="1.8" />
                <path d="M3 21c3-6 7-9 12-12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-bold text-forest">Wheat leaf check</p>
              <p className="text-xs text-deep/60">English and Urdu guidance</p>
            </div>
          </div>
        </div>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <section className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <article className="rounded-3xl border border-sage bg-white p-5 shadow-sm sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest/60">
            01 · Add a crop photo
          </p>
          <h2 className="mt-2 text-lg font-bold text-forest">Scan a leaf</h2>
          <label
            htmlFor="leaf-upload"
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
            className="mt-4 flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-sage bg-canvas px-5 py-6 text-center transition-colors hover:border-forest/40 hover:bg-sage/30 focus-within:ring-2 focus-within:ring-lime"
          >
            <span className="grid h-11 w-11 place-items-center rounded-full bg-sage text-forest" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                <path d="M12 16V4m0 0L7 9m5-5 5 5M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="mt-3 text-sm font-bold text-forest">Upload or drop a leaf photo</span>
            <span className="mt-1 text-xs text-deep/60">JPG, PNG, or another image format</span>
            <input
              id="leaf-upload"
              type="file"
              accept="image/*"
              disabled={loading}
              onChange={(event) => {
                handleFile(event.target.files?.[0]);
                event.target.value = "";
              }}
              className="sr-only"
            />
          </label>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => runDiagnosis(null, "/samples/diseased-leaf.svg")}
              className="min-h-11 rounded-xl bg-lime px-4 py-2.5 text-sm font-bold text-forest transition-colors hover:bg-lime/80 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
            >
              Try Sample Leaf
            </button>
            <p className="text-xs text-deep/55">Sample opens offline from this app.</p>
          </div>
          {previewUrl && (
            <img
              src={previewUrl}
              alt={previewUrl.startsWith("blob:") ? "Uploaded wheat leaf preview" : "Sample wheat leaf showing yellow stripe rust"}
              className="mt-4 max-h-56 w-full rounded-2xl border border-sage bg-canvas object-contain p-2"
            />
          )}
          {loading && <Spinner label="Checking the leaf and saving its local signal…" />}
        </article>

        <article className="rounded-3xl border border-sage bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest/60">
                02 · Crop assessment
              </p>
              <h2 className="mt-2 text-lg font-bold text-forest">Diagnosis and next steps</h2>
            </div>
            {signalSaved && (
              <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-sage px-3 py-1.5 text-xs font-bold text-forest">
                <span className="h-2 w-2 rounded-full bg-forest" aria-hidden="true" />
                Local demand signal saved
              </span>
            )}
          </div>

          {diagnosis ? (
            <div className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-canvas p-4">
                  <p className="text-xs font-semibold text-deep/55">Crop</p>
                  <p className="mt-1 font-bold text-forest">{diagnosis.crop}</p>
                </div>
                <div className="rounded-2xl bg-canvas p-4">
                  <p className="text-xs font-semibold text-deep/55">Severity</p>
                  <span className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${severityClass}`}>
                    {diagnosis.severity}
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-sage bg-white p-4">
                <p className="text-xs font-semibold text-deep/55">Disease</p>
                <p className="mt-1 text-lg font-bold text-forest">{diagnosis.disease}</p>
              </div>
              <div className="rounded-2xl border border-sage bg-sage/35 p-4">
                <p className="text-xs font-semibold text-deep/55">Recommended product</p>
                <p className="mt-1 font-bold text-forest">{diagnosis.recommendedProduct}</p>
              </div>
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-forest">Treatment guidance</h3>
                  <div className="flex rounded-lg bg-canvas p-1" role="group" aria-label="Treatment language">
                    {[
                      { code: "EN", label: "English" },
                      { code: "UR", label: "اردو" },
                    ].map((option) => (
                      <button
                        key={option.code}
                        type="button"
                        onClick={() => setLanguage(option.code)}
                        aria-pressed={language === option.code}
                        className={`min-h-9 rounded-md px-3 text-xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest ${
                          language === option.code
                            ? "bg-forest text-white"
                            : "text-deep/65 hover:bg-sage"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
                <p
                  dir={language === "UR" ? "rtl" : "ltr"}
                  lang={language === "UR" ? "ur" : "en"}
                  className="mt-2 rounded-xl bg-canvas px-4 py-3 text-sm leading-6 text-deep"
                >
                  {treatment}
                </p>
              </div>
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950">
                Agricultural safety: this AI assessment is an early guide, not a confirmed diagnosis or prescription. For severe or unclear symptoms, confirm with a qualified local agriculture officer before applying any treatment.
              </p>
            </div>
          ) : (
            <div className="mt-5 flex min-h-64 flex-col items-center justify-center rounded-2xl bg-canvas px-5 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sage text-forest" aria-hidden="true">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none">
                  <path d="M20 4C11 4 5 7 5 14c0 3 2 5 5 5 7 0 10-6 10-15Z" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M3 21c3-6 7-9 12-12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              </span>
              <p className="mt-3 font-semibold text-forest">Your assessment will appear here</p>
              <p className="mt-1 max-w-xs text-xs leading-5 text-deep/60">
                Upload a leaf image or try the sample to see disease guidance and local dealer availability.
              </p>
            </div>
          )}
        </article>
      </section>

      <DealerMap
        shops={shops}
        recommendedProduct={diagnosis?.recommendedProduct || ""}
        district={district}
      />
    </div>
  );
}
