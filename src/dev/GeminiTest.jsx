import { useState } from 'react'
import { diagnoseCrop, scanBill, generateBusinessPlan } from '../services/aiService'
// Dev-only harness — not imported by the app. Run via a temporary route or
// by importing this component while testing Gemini calls.

const SAMPLE_PATHS = {
  leaf: '/samples/sample-leaf.jpg',
  bill: '/samples/sample-bill.jpg',
}

async function fetchSample(path, fallbackName) {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`Sample not found: ${path}`)
  const blob = await res.blob()
  return new File([blob], fallbackName, { type: blob.type || 'image/jpeg' })
}

function Result({ title, data, error }) {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900 p-3">
      <h3 className="mb-2 text-sm font-semibold text-sky-400">{title}</h3>
      {error ? (
        <p className="text-xs text-red-400">{error}</p>
      ) : data ? (
        <pre className="overflow-auto text-xs text-slate-300">{JSON.stringify(data, null, 2)}</pre>
      ) : (
        <p className="text-xs text-slate-500">No result yet</p>
      )}
    </div>
  )
}

export default function GeminiTest() {
  const [leafFile, setLeafFile] = useState(null)
  const [billFile, setBillFile] = useState(null)
  const [goal, setGoal] = useState('Scale FLUX to 500 agri-shops in KP')
  const [diag, setDiag] = useState(null)
  const [bill, setBill] = useState(null)
  const [plan, setPlan] = useState(null)
  const [busy, setBusy] = useState('')

  async function run(label, fn) {
    setBusy(label)
    try {
      return await fn()
    } catch (e) {
      return { __error: e.message }
    } finally {
      setBusy('')
    }
  }

  async function testDiagnose(useSample) {
    const file = useSample
      ? await fetchSample(SAMPLE_PATHS.leaf, 'sample-leaf.jpg').catch(() => {
          alert('public/samples/sample-leaf.jpg not found — pick a file instead')
          return null
        })
      : leafFile
    if (!file) return
    setDiag(await run('diagnoseCrop', () => diagnoseCrop(file)))
  }

  async function testScanBill(useSample) {
    const file = useSample
      ? await fetchSample(SAMPLE_PATHS.bill, 'sample-bill.jpg').catch(() => {
          alert('public/samples/sample-bill.jpg not found — pick a file instead')
          return null
        })
      : billFile
    if (!file) return
    setBill(await run('scanBill', () => scanBill(file)))
  }

  async function testPlan() {
    setPlan(await run('generateBusinessPlan', () => generateBusinessPlan(goal, { diseasesCount: 12, revenuePKR: 45000 })))
  }

  const inputCls = 'text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-sky-600 file:px-2 file:py-1 file:text-white'
  const btnCls = 'rounded bg-sky-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50'

  return (
    <section className="mx-auto max-w-2xl space-y-4 p-4">
      <h2 className="text-lg font-bold text-white">Gemini API Test (temporary)</h2>

      <div className="space-y-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <p className="text-sm text-slate-300">1. diagnoseCrop(imageFile)</p>
        <input type="file" accept="image/*" className={inputCls} onChange={(e) => setLeafFile(e.target.files?.[0] || null)} />
        <div className="flex gap-2">
          <button className={btnCls} disabled={busy === 'diagnoseCrop' || (!leafFile && busy !== 'diagnoseCrop') && false} onClick={() => testDiagnose(false)}>
            {busy === 'diagnoseCrop' ? 'Running…' : 'Test (file)'}
          </button>
          <button className={btnCls} onClick={() => testDiagnose(true)}>Test sample-leaf.jpg</button>
        </div>
        <Result title="diagnoseCrop result" data={diag?.__error ? null : diag} error={diag?.__error} />
      </div>

      <div className="space-y-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <p className="text-sm text-slate-300">2. scanBill(imageFile)</p>
        <input type="file" accept="image/*" className={inputCls} onChange={(e) => setBillFile(e.target.files?.[0] || null)} />
        <div className="flex gap-2">
          <button className={btnCls} onClick={() => testScanBill(false)}>Test (file)</button>
          <button className={btnCls} onClick={() => testScanBill(true)}>Test sample-bill.jpg</button>
        </div>
        <Result title="scanBill result" data={bill?.__error ? null : bill} error={bill?.__error} />
      </div>

      <div className="space-y-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <p className="text-sm text-slate-300">3. generateBusinessPlan(goalText, liveStats)</p>
        <input
          className="w-full rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-200"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
        />
        <button className={btnCls} disabled={busy === 'generateBusinessPlan'} onClick={testPlan}>
          {busy === 'generateBusinessPlan' ? 'Running…' : 'Test'}
        </button>
        <Result title="generateBusinessPlan result" data={plan?.__error ? null : plan} error={plan?.__error} />
      </div>
    </section>
  )
}
