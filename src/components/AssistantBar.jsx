import { useState } from "react";

const COPY = {
  EN: {
    label: "Ask your local assistant",
    prompt: "Ask about crops, stock, or local demand…",
    send: "Ask",
    response: (district, question) =>
      `${district} update: check today's crop alerts and nearby shop stock before you decide. ${
        question ? `I’ll help you with “${question}”.` : "What would you like to know?"
      }`,
  },
  UR: {
    label: "اپنے مقامی معاون سے پوچھیں",
    prompt: "فصل، اسٹاک یا مقامی طلب کے بارے میں پوچھیں…",
    send: "پوچھیں",
    response: (district, question) =>
      `${district} کی تازہ معلومات: فیصلہ کرنے سے پہلے آج کے فصل کے انتباہات اور قریبی دکانوں کا اسٹاک دیکھیں۔ ${
        question ? `آپ کا سوال: “${question}”` : "آپ کیا جاننا چاہتے ہیں؟"
      }`,
  },
  PS: {
    label: "له خپل ځايي مرستیال څخه وپوښتئ",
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
  const copy = COPY[language];

  function handleSubmit(event) {
    event.preventDefault();
    setAnswer(copy.response(district, question.trim()));
  }

  return (
    <aside className="fixed inset-x-0 bottom-0 z-30 px-3 pb-3 sm:px-6 sm:pb-5">
      <div className="mx-auto max-w-5xl rounded-2xl border border-sage bg-white/95 p-3 shadow-[0_12px_40px_rgba(16,37,28,0.16)] backdrop-blur sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-forest">{copy.label}</p>
            <p className="mt-0.5 text-xs text-deep/60">
              {district} district · SmartGrow field guide
            </p>
          </div>
          <div className="flex rounded-lg bg-canvas p-1" role="group" aria-label="Assistant language">
            {Object.keys(COPY).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                aria-pressed={language === code}
                className={`min-h-9 min-w-11 rounded-md px-2 text-xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest ${
                  language === code ? "bg-forest text-white" : "text-deep/65 hover:bg-sage"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
          <label className="sr-only" htmlFor="assistant-question">{copy.prompt}</label>
          <input
            id="assistant-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={copy.prompt}
            className="min-w-0 flex-1 rounded-xl border border-sage bg-canvas px-3 py-2.5 text-sm text-deep outline-none placeholder:text-deep/45 focus:border-forest focus:ring-2 focus:ring-lime"
          />
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-lime px-4 text-sm font-bold text-forest transition-colors hover:bg-lime/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            {copy.send}
          </button>
        </form>
        {answer && (
          <p aria-live="polite" className="mt-2 text-sm leading-5 text-deep/80">
            {answer}
          </p>
        )}
      </div>
    </aside>
  );
}
