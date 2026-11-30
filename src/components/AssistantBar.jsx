import { useState } from "react";
import { askAssistant } from "../services/aiService";

const COPY = {
  EN: {
    label: "Field assistant",
    prompt: "Ask about crops, stock, or local demand…",
    send: "Ask",
    response: (district, question) =>
      `${district} update: check today's crop alerts and nearby shop stock before you decide. ${
        question ? `I’ll help you with “${question}”.` : "What would you like to know?"
      }`,
  },
  UR: {
    label: "مقامی معاون",
    prompt: "فصل، اسٹاک یا مقامی طلب کے بارے میں پوچھیں…",
    send: "پوچھیں",
    response: (district, question) =>
      `${district} کی تازہ معلومات: فیصلہ کرنے سے پہلے آج کے فصل کے انتباہات اور قریبی دکانوں کا اسٹاک دیکھیں۔ ${
        question ? `آپ کا سوال: “${question}”` : "آپ کیا جاننا چاہتے ہیں؟"
      }`,
  },
  PS: {
    label: "ځايي مرستیال",
    prompt: "د فصل، زېرمتون یا ځايي غوښتنې په اړه وپوښتئ…",
    send: "پوښتنه",
    response: (district, question) =>
      `د ${district} تازه معلومات: تر پرېکړې مخکې د فصل خبرتیاوې او د نږدې دوکانونو زېرمتون وګورئ. ${
        question ? `ستاسو پوښتنه: “${question}”` : "څه معلومات غواړئ؟"
      }`,
  },
};

export default function AssistantBar({ district }) {
  const [language, setLanguage] = useState("EN");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);
  const copy = COPY[language];

  async function handleSubmit(event) {
    event.preventDefault();
    const q = question.trim();
    if (!q) return;
    setAsking(true);
    try {
      const result = await askAssistant(q, { district, language });
      setAnswer(result.answer || copy.response(district, q));
    } catch {
      setAnswer(copy.response(district, q));
    } finally {
      setAsking(false);
    }
  }

  return (
    <aside className="fixed inset-x-0 bottom-0 z-30 px-3 pb-3 sm:px-6 sm:pb-4">
      <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-sage bg-white shadow-[0_10px_36px_rgba(16,37,28,0.14)]">
        {answer && (
          <div className="border-b border-sage/80 bg-canvas/70 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <p
                aria-live="polite"
                dir={language !== "EN" ? "rtl" : "ltr"}
                lang={language === "UR" ? "ur" : language === "PS" ? "ps" : "en"}
                className="text-sm leading-6 text-deep/85"
              >
                {answer}
              </p>
              <button
                type="button"
                onClick={() => setAnswer("")}
                aria-label="Dismiss reply"
                className="shrink-0 rounded-md p-1 text-deep/45 transition-colors hover:bg-sage hover:text-forest focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest"
              >
                <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" aria-hidden="true">
                  <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
        )}
        <form onSubmit={handleSubmit} className="flex items-center gap-2 px-3 py-2.5">
          <label className="sr-only" htmlFor="assistant-question">{copy.label} · {copy.prompt}</label>
          <div className="flex shrink-0 rounded-lg bg-canvas p-0.5" role="group" aria-label="Assistant language">
            {Object.keys(COPY).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                aria-pressed={language === code}
                className={`min-h-8 min-w-9 rounded-md px-1.5 font-mono text-[11px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest ${
                  language === code ? "bg-forest text-white" : "text-deep/60 hover:bg-sage"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
          <input
            id="assistant-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={copy.prompt}
            className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-deep outline-none placeholder:text-deep/45"
          />
          <button
            type="submit"
            disabled={asking}
            className="shrink-0 rounded-lg bg-forest px-3.5 py-2 text-xs font-bold text-white transition-colors duration-200 hover:bg-deep disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            {asking ? "…" : copy.send}
          </button>
        </form>
      </div>
    </aside>
  );
}
