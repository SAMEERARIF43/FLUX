export default function Spinner({ label = 'Thinking…' }) {
  return (
    <div className="spinner-wrap" role="status" aria-live="polite">
      <div className="spinner" />
      <p className="spinner-label">{label}</p>
    </div>
  )
}
