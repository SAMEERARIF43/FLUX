export default function Spinner({ label = "Analyzing with Gemini AI..." }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-4 text-forest">
      <div aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-sage border-t-forest" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

