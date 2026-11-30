export default function Spinner({ label = 'Thinking…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-8" role="status" aria-live="polite">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-700 border-t-sky-400" />
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  )
}
