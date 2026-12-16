'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { dimensions, issues, references, rubric, shortDimensions, summarize, verdicts, weights, type Result, type Run, type RowError } from '@/lib/evaluation'

const paths: Record<string, ReactNode> = {
  pulse: <path d="M2 12h5l3-7 4 14 3-7h5"/>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
  file: <><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Zm0 0v7h7M8 14h8m-8 3h6"/></>,
  book: <><path d="M4 19V5a2 2 0 0 1 2-2h14v18H6a2 2 0 1 1 0-4h14M8 7h8m-8 4h6"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  chevron: <path d="m6 9 6 6 6-6"/>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>,
  up: <path d="m6 16 12-12M8 4h10v10"/>,
  filter: <><path d="M4 7h16M7 12h10m-7 5h4"/><circle cx="8" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
  target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
  check: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
  alert: <><path d="m10.3 4-8 14a1.5 1.5 0 0 0 1.3 2.3h16.8a1.5 1.5 0 0 0 1.3-2.3l-8-14a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 3v.2"/></>,
  download: <><path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/></>,
  x: <path d="m6 6 12 12M18 6 6 18"/>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
  upload: <><path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4"/></>,
  spark: <><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/></>,
}
function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{paths[name]}</svg>
}

const card = 'rounded-[15px] border border-line bg-white shadow-[0_2px_4px_#20234d05]'
const primary = 'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[9px] bg-accent px-4 text-sm font-semibold whitespace-nowrap text-white shadow-[0_2px_4px_#5343d335] hover:bg-[#4434bc] disabled:cursor-not-allowed disabled:opacity-55'
const secondary = 'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[9px] border border-line bg-white px-3.5 text-sm font-semibold whitespace-nowrap text-[#373b54] hover:bg-[#f5f4ff] disabled:cursor-not-allowed disabled:opacity-55'
const field = 'min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink'
const colors = ['#18a57b', '#e9a740', '#e36c7b']
const badge = ['bg-[#e5f7ef] text-[#11674c]', 'bg-[#fff3dc] text-[#81510c]', 'bg-[#fdecef] text-[#a12d46]']
const nav = [{ title: 'Overview', icon: 'grid' }, { title: 'Evaluations', icon: 'layers' }, { title: 'Reports', icon: 'file' }, { title: 'Documentation', icon: 'book' }] as const
type View = typeof nav[number]['title']
type Entry = { run: Run; result: Result; index: number }
const fmt = (n: number) => n.toFixed(1)
const date = (d: string) => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(d))
const emptySummary = summarize([])

function CardTitle({ title, subtitle, extra }: { title: string; subtitle: string; extra?: ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-display text-[17px] font-extrabold tracking-[-.025em] text-ink">{title}</h2><p className="mt-1 text-sm text-muted">{subtitle}</p></div>{extra}</div>
}

function Stat({ title, value, note, icon, tint, onClick }: { title: string; value: ReactNode; note: ReactNode; icon: string; tint: string; onClick: () => void }) {
  return <button onClick={onClick} className={`${card} min-w-0 p-4 text-left hover:border-[#b4aaf2] sm:p-[18px]`}>
    <div className="flex min-h-9 items-center justify-between gap-2"><span className="text-sm font-semibold text-muted">{title}</span><span className={`grid size-9 shrink-0 place-items-center rounded-[9px] ${tint}`}><Icon name={icon} size={17}/></span></div>
    <div className="mt-2 font-display text-[30px] leading-none font-extrabold tracking-[-.055em] text-ink">{value}</div>
    <div className="mt-2.5 text-sm text-muted">{note}</div>
  </button>
}

function Trend({ data, mode, onMode, onBatch }: { data: { run: Run; stats: ReturnType<typeof summarize> }[]; mode: string; onMode: (s: string) => void; onBatch: (s: string) => void }) {
  const graphData = data.slice(-8)
  const values = graphData.map(({ stats }) => stats.average)
  const x = (i: number) => values.length === 1 ? 350 : 8 + i * 684 / (values.length - 1)
  const y = (n: number) => 160 - n * 1.55
  const line = values.map((v, i) => i === 0 ? `M ${x(i)} ${y(v)}` : `C ${(x(i - 1) + x(i)) / 2} ${y(values[i - 1])}, ${(x(i - 1) + x(i)) / 2} ${y(v)}, ${x(i)} ${y(v)}`).join(' ')
  return <section className={`${card} min-w-0 p-5`}>
    <CardTitle title="Evaluation trends" subtitle="Response quality across recent batches" extra={<div className="flex rounded-lg border border-line bg-[#f7f7fb] p-0.5" aria-label="Trend metric">{['Scores', 'Verdicts'].map(m => <button key={m} aria-pressed={mode === m} className={`min-h-10 rounded-md px-2.5 text-sm font-semibold ${mode === m ? 'bg-white text-accent shadow-sm' : 'text-muted hover:text-ink'}`} onClick={() => onMode(m)}>{m}</button>)}</div>}/>
    {!graphData.length ? <div className="grid h-51 place-items-center text-center text-sm text-muted">Run a batch evaluation to see quality trends.</div> : <>
      <div className="mt-6 grid grid-cols-[35px_1fr] gap-2">
        <div className="flex h-[167px] flex-col justify-between text-right text-xs text-muted">{[100, 75, 50, 25, 0].map(v => <span key={v}>{v}{mode === 'Verdicts' ? '%' : ''}</span>)}</div>
        <svg className="h-[167px] w-full overflow-visible" viewBox="0 0 700 170" preserveAspectRatio="none" role="img" aria-label={graphData.map(({ run, stats }) => `${run.name}: ${mode === 'Scores' ? fmt(stats.average) : stats.rates.map((r, i) => `${verdicts[i]} ${r}%`).join(', ')}`).join('; ')}>
          <defs><linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#8170f2" stopOpacity=".25"/><stop offset="1" stopColor="#8170f2" stopOpacity=".025"/></linearGradient></defs>
          {[100, 75, 50, 25, 0].map(v => <line key={v} x1="0" x2="700" y1={y(v)} y2={y(v)} stroke="#eaebf4" strokeDasharray={v ? '4 4' : undefined} vectorEffect="non-scaling-stroke"/>)}
          {mode === 'Scores' ? <>
            {values.length > 1 && <path d={`${line} L ${x(values.length - 1)} 160 L ${x(0)} 160 Z`} fill="url(#trend-fill)"/>}
            <path d={line} fill="none" stroke="#6754e7" strokeWidth="2.75" vectorEffect="non-scaling-stroke"/>
            {values.map((v, i) => <circle key={graphData[i].run.key} cx={x(i)} cy={y(v)} r="4" fill="white" stroke="#6754e7" strokeWidth="2.1" vectorEffect="non-scaling-stroke"><title>{graphData[i].run.name}: {fmt(v)}</title></circle>)}
          </> : graphData.map(({ run, stats }, i) => {
            let offset = 0
            return <g key={run.key}>{stats.counts.map((count, v) => {
              const height = count / stats.total * 155
              offset += height
              return <rect key={v} x={(i + .5) * 700 / graphData.length - 20} y={160 - offset} width="40" height={height} fill={colors[v]}><title>{run.name}: {verdicts[v]} {count}</title></rect>
            })}</g>
          })}
        </svg>
        <span/>
        <div className="flex w-full flex-wrap justify-between gap-x-1">
          {graphData.map(({ run }) => <button key={run.key} onClick={() => onBatch(run.key)} aria-label={`Filter to ${run.name}`} className="min-h-11 text-xs font-medium text-muted hover:text-accent">{date(run.date)}</button>)}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-muted">
        {mode === 'Scores' ? <span className="flex items-center gap-2"><i className="h-[3px] w-4 rounded-full bg-[#6754e7]"/>Average weighted score</span> : verdicts.map((v, i) => <span key={v} className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ backgroundColor: colors[i] }}/>{v}</span>)}
      </div>
    </>}
  </section>
}

function VerdictChart({ stats, select }: { stats: ReturnType<typeof summarize>; select: (value: string) => void }) {
  let offset = 0
  return <section className={`${card} min-w-0 p-5`}>
    <CardTitle title="Verdict breakdown" subtitle="Outcome distribution for selected results"/>
    <div className="relative mx-auto mt-4 grid size-[156px] place-items-center">
      <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
        <circle cx="80" cy="80" r="65" fill="none" stroke="#edebf6" strokeWidth="16"/>
        {stats.counts.map((n, i) => {
          const length = n / (stats.total || 1) * 408.4
          const start = offset
          offset += length
          return n > 0 && <circle key={i} cx="80" cy="80" r="65" fill="none" stroke={colors[i]} strokeWidth="16" strokeDasharray={`${Math.max(0, length - (n === stats.total ? 0 : 3))} 408.4`} strokeDashoffset={-start}/>
        })}
      </svg>
      <div className="text-center"><div className="font-display text-[30px] leading-tight font-extrabold tracking-[-.05em]">{stats.total}</div><div className="text-xs font-semibold text-muted">Responses</div></div>
    </div>
    <div className="mt-2 divide-y divide-line">{verdicts.map((v, i) => <button key={v} onClick={() => select(v)} className="flex min-h-11 w-full items-center gap-2 rounded-sm text-left text-sm hover:bg-[#f8f7ff]"><i className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[i] }}/><span className="grow font-medium">{v}</span><strong className="tabular-nums">{stats.counts[i]}</strong><span className="w-11 text-right text-muted">{stats.rates[i]}%</span></button>)}</div>
  </section>
}

function DimensionsPanel({ stats, filter }: { stats: ReturnType<typeof summarize>; filter: (issue: string) => void }) {
  return <div className="grid min-w-0 gap-4 min-[1120px]:grid-cols-2">
    <section className={`${card} p-5`}><CardTitle title="Dimension scores" subtitle="Average score and distribution by evaluation dimension"/>
      <div className="mt-5 space-y-4">{dimensions.map((d, i) => <div key={d}><div className="mb-2 flex justify-between gap-2 text-sm"><strong>{d}</strong><span className="tabular-nums text-muted">{stats.total ? `${fmt(stats.averages[i])} / 100` : '—'}</span></div><div className="h-2 rounded-full bg-[#efedf8]"><div className="h-full rounded-full bg-[#7563e6]" style={{ width: `${stats.averages[i]}%` }}/></div><div className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted">{stats.distribution[i].map((n, j) => <span key={j} className="rounded bg-[#f4f2fe] px-1.5 py-0.5">{['0–24', '25–49', '50–74', '75–89', '90–100'][j]}: {n}</span>)}</div></div>)}</div>
    </section>
    <section className={`${card} p-5`}><CardTitle title="Common evaluation issues" subtitle="Select an issue to review affected responses"/>
      <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-lg bg-[#f7f5ff] p-3 text-sm"><strong className="block font-display text-xl">{stats.claims}</strong>Unsupported statements</div><div className="rounded-lg bg-[#fff6e8] p-3 text-sm"><strong className="block font-display text-xl">{stats.missing}</strong>Missing reference points</div></div>
      <div className="mt-3 divide-y divide-line">{stats.issues.map(i => <button onClick={() => filter(i.label)} key={i.label} className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-semibold hover:text-accent"><span>{i.label}</span><span className="flex items-center gap-2 text-muted">{i.count}<Icon name="arrow" size={15}/></span></button>)}</div>
    </section>
  </div>
}

function Records({ entries, select }: { entries: Entry[]; select: (row: Entry) => void }) {
  const [limit, setLimit] = useState(10)
  return <section className={`${card} min-w-0`}>
    <div className="p-5"><CardTitle title="Evaluation results" subtitle={`${entries.length} ${entries.length === 1 ? 'response' : 'responses'} in the current selection`}/></div>
    {!entries.length ? <p className="border-t border-line p-5 text-sm text-muted">No results match this selection.</p> :
      <><div className="grid grid-cols-[minmax(0,1fr)_80px] gap-3 border-t border-line bg-[#f8f8fc] px-5 py-3 text-sm font-semibold text-muted sm:grid-cols-[minmax(0,1.8fr)_minmax(0,.8fr)_minmax(0,1fr)_80px]"><span>Response</span><span className="hidden sm:block">AI source</span><span className="hidden sm:block">Verdict</span><span className="text-right">Score</span></div>
      {entries.slice(0, limit).map(entry => {
        const { run, result, index } = entry
        return <button key={`${run.key}-${index}`} className="grid min-h-16 w-full grid-cols-[minmax(0,1fr)_80px] items-center gap-3 border-t border-line px-5 py-2 text-left text-sm hover:bg-[#f7f5ff] sm:grid-cols-[minmax(0,1.8fr)_minmax(0,.8fr)_minmax(0,1fr)_80px]" onClick={() => select(entry)}>
          <span className="min-w-0"><strong className="block truncate">{result.question}</strong><span className="block truncate text-muted">{run.name}</span><span className="mt-1 block text-muted sm:hidden">{result.verdict}</span></span>
          <span className="hidden truncate text-muted sm:block">{result.model}</span><span className={`hidden w-fit rounded-full px-2.5 py-1 text-xs font-semibold sm:block ${badge[verdicts.indexOf(result.verdict)]}`}>{result.verdict}</span>
          <strong className="flex items-center justify-end gap-2 tabular-nums">{result.overall}<Icon name="arrow" size={15}/></strong>
        </button>
      })}
      {entries.length > limit && <div className="p-4 text-center"><button className={secondary} onClick={() => setLimit(limit + 10)}>Show more responses</button></div>}</>}
  </section>
}

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-labelledby="modal-title" onCancel={e => { e.preventDefault(); close() }} className="m-auto max-h-[90dvh] w-[min(94vw,720px)] overflow-auto rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-[#15152c]/55">
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-5 py-3"><h2 id="modal-title" className="font-display text-xl font-extrabold">{title}</h2><button aria-label="Close dialog" className={secondary} onClick={close}><Icon name="x"/></button></div><div className="p-5">{children}</div>
  </dialog>
}

function Details({ entry, printable = false }: { entry: Entry; printable?: boolean }) {
  const { result, run, index } = entry
  return <article className="space-y-4 break-words">
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted"><span className={`rounded-full px-2.5 py-1 font-semibold ${badge[verdicts.indexOf(result.verdict)]}`}>{result.verdict}</span><strong className="text-ink">{result.overall} / 100</strong><span>{result.model} · {run.name} · Response {index + 1}</span></div>
    <div><h3 className="mb-1 font-bold">{result.question}</h3><p className="whitespace-pre-wrap text-sm text-muted">{result.response}</p></div>
    <div className={`grid gap-2 ${printable ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>{dimensions.map((d, i) => <div key={d} className="rounded-lg border border-line p-3"><h3 className="text-sm font-bold">{d} · {result.scores[i]}/100</h3><p className="mt-1 text-sm text-muted">{result.reasoning[i]}</p></div>)}</div>
    <div><h3 className="font-bold">Evidence · {result.source}</h3><p className="mt-1 whitespace-pre-wrap text-sm text-muted">{result.evidence}</p></div>
    {([['Unsupported claims', result.unsupported], ['Missing reference points', result.missing]] as const).map(([title, list]) => <div key={title}><h3 className="font-bold">{title}</h3>{list.length ? <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">{list.map((value, i) => <li key={i}>{value}</li>)}</ul> : <p className="text-sm text-muted">None identified.</p>}</div>)}
  </article>
}

function EvaluationForm({ onSave, initialMode }: { onSave: (run: Run) => void; initialMode: 'Single' | 'Batch' }) {
  const [mode, setMode] = useState(initialMode)
  const [name, setName] = useState('')
  const [question, setQuestion] = useState('')
  const [response, setResponse] = useState('')
  const [reference, setReference] = useState('')
  const [model, setModel] = useState('')
  const [csv, setCSV] = useState('')
  const [file, setFile] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [rowErrors, setRowErrors] = useState<RowError[]>([])
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPending(true); setError(''); setRowErrors([])
    try {
      const request = await fetch('/api/evaluation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode, name: name || file, question, response, reference, model, csv }) })
      const payload = await request.json()
      if (!request.ok) { setRowErrors(payload.errors ?? []); throw new Error(payload.error) }
      onSave(payload.run)
    } catch (e) { setError(e instanceof Error ? e.message : 'Evaluation failed.') }
    finally { setPending(false) }
  }
  return <form onSubmit={submit} className="space-y-4">
    <div className="flex flex-wrap gap-2">{(['Single', 'Batch'] as const).map(m => <button type="button" key={m} aria-pressed={mode === m} className={mode === m ? primary : secondary} onClick={() => { setMode(m); setError(''); setRowErrors([]) }}>{m === 'Single' ? 'Single response' : 'CSV batch'}</button>)}</div>
    <p className="text-sm text-muted">This workspace uses a deterministic reference checker, not an LLM judge. Saved submissions are available in this browser. Do not submit sensitive data.</p>
    <label className="block space-y-1 text-sm font-semibold"><span>Evaluation name</span><input className={field} value={name} maxLength={100} placeholder="Optional run name" onChange={e => setName(e.target.value)}/></label>
    {mode === 'Single' ? <>
      <label className="block space-y-1 text-sm font-semibold"><span>AI source</span><input className={field} value={model} maxLength={80} placeholder="e.g. Atlas Assist" onChange={e => setModel(e.target.value)}/></label>
      <label className="block space-y-1 text-sm font-semibold"><span>Question</span><textarea className={field} value={question} required maxLength={600} rows={2} onChange={e => setQuestion(e.target.value)}/></label>
      <label className="block space-y-1 text-sm font-semibold"><span>AI response</span><textarea className={field} value={response} required maxLength={6000} rows={3} onChange={e => setResponse(e.target.value)}/></label>
      <label className="block space-y-1 text-sm font-semibold"><span>Reference answer</span><textarea className={field} value={reference} maxLength={6000} placeholder="Optional — matching topics use the bundled reference library" rows={2} onChange={e => setReference(e.target.value)}/></label>
      <button type="button" className={secondary} onClick={() => { setModel('Atlas Assist · example'); setQuestion(references[0].question); setResponse('Mercury is the closest planet to the Sun. Mercury orbits the Sun in about 100 Earth days.'); setReference('') }}><Icon name="spark"/>Try an example</button>
    </> : <>
      <label className="block rounded-xl border border-dashed border-[#a59ae7] bg-[#f8f7ff] p-4 text-sm font-semibold"><span className="mb-2 flex items-center gap-2"><Icon name="upload"/>Upload evaluation CSV</span><input type="file" accept=".csv,text/csv" className="block min-h-11 w-full text-sm file:mr-3 file:min-h-10 file:cursor-pointer file:rounded file:bg-white file:px-3 file:font-semibold" onChange={async e => {
        const picked = e.target.files?.[0]
        if (!picked) return
        setError(''); setCSV(''); setFile('')
        try {
          if (picked.size > 1_300_000) throw new Error('Choose a CSV smaller than 1.3 MB.')
          setCSV(await picked.text()); setFile(picked.name)
        } catch (e) { setError(e instanceof Error ? e.message : 'File could not be opened.') }
      }}/></label>
      {file && <p className="text-sm font-semibold text-muted">Loaded: {file}</p>}
      <p className="text-sm text-muted"><strong>Required:</strong> question, response. <strong>Optional:</strong> model, reference. Up to 200 data rows per submission.</p>
      <a className={secondary} href="/evaluation-check.csv" download><Icon name="download" size={16}/>Download test CSV</a>
    </>}
    {error && <div role="alert" className="rounded-lg bg-[#fdecef] p-3 text-sm text-[#89213a]"><strong>{error}</strong>{rowErrors.length > 0 && <ul className="mt-1 list-disc pl-4">{rowErrors.map(r => <li key={r.row}>Row {r.row}: {r.message}</li>)}</ul>}</div>}
    <div className="flex justify-end"><button className={primary} disabled={pending || (mode === 'Batch' && !csv)} type="submit"><Icon name="pulse"/>{pending ? 'Evaluating…' : 'Run evaluation'}</button></div>
  </form>
}

function PrintReport({ entries, runs, onlyFlagged }: { entries: Entry[]; runs: Run[]; onlyFlagged: boolean }) {
  const stats = summarize(entries.map(e => e.result))
  const selected = onlyFlagged ? entries.filter(e => e.result.unsupported.length || e.result.missing.length || e.result.verdict !== 'Pass') : entries
  return <section id="report-print" className="hidden bg-white text-sm text-ink">
    <header className="mb-6 border-b-2 border-accent pb-5"><div className="font-display text-sm font-extrabold tracking-widest text-accent">EVALSIGNAL / QUALITY REPORT</div><h1 className="mt-2 font-display text-3xl font-extrabold">Evaluation report</h1><p className="mt-2 text-muted">{runs.length === 1 ? runs[0].name : `${runs.length} selected evaluations`} · {rubric} · Exported {new Date().toISOString().slice(0, 10)}</p><p className="mt-2 text-muted">Unsupported findings are lexical signals. Review them against the supplied evidence.</p></header>
    <h2 className="font-display text-xl font-extrabold">Executive summary</h2>
    <p className="mt-2">{stats.total} evaluated responses · Average weighted score {fmt(stats.average)} / 100 · {stats.flagged} responses with {stats.claims} unsupported claims · {stats.incomplete} incomplete responses with {stats.missing} missing points.</p>
    <div className="my-3 flex h-3 overflow-hidden rounded bg-[#eeeaf9]">{stats.counts.map((n, i) => <span key={i} style={{ width: `${100 * n / (stats.total || 1)}%`, backgroundColor: colors[i] }}/>)}</div>
    <p>{verdicts.map((v, i) => `${v}: ${stats.counts[i]} (${stats.rates[i]}%)`).join(' · ')}</p>
    <table className="my-5 w-full border-collapse text-left"><caption className="mb-2 text-left text-base font-bold">Dimension breakdown</caption><thead><tr className="bg-[#eeebfc]"><th className="p-2">Dimension</th><th className="p-2">Weight</th><th className="p-2">Average / 100</th></tr></thead><tbody>{dimensions.map((d, i) => <tr key={d} className="border-b border-line"><th className="p-2">{d}</th><td className="p-2">{weights[i] * 100}%</td><td className="p-2">{fmt(stats.averages[i])}</td></tr>)}</tbody></table>
    <h2 className="font-display text-xl font-extrabold">Recommendations</h2>
    <ul className="my-2 list-disc space-y-1 pl-5">{stats.issues.filter(i => i.count).map(i => <li key={i.label}><strong>{i.label} ({i.count}):</strong> {i.advice}</li>)}{!stats.issues.some(i => i.count) && <li>No recurring issues identified in this selection.</li>}</ul>
    <h2 className="mt-5 font-display text-xl font-extrabold">Submission metadata</h2>
    <ul className="my-2 list-disc space-y-1 pl-5">{runs.map(run => <li key={run.key}>{run.name} · {run.mode} · {run.date.slice(0, 10)} · {run.demo ? 'Synthetic demo' : 'Workspace submission'} · {run.results.length} saved, {run.errors.length} rejected
      {!!run.errors.length && <ul className="list-disc pl-5">{run.errors.map(e => <li key={e.row}>Row {e.row}: {e.message}</li>)}</ul>}</li>)}</ul>
    <h2 className="mt-6 font-display text-xl font-extrabold">{onlyFlagged ? 'Flagged responses' : 'Individual responses'} ({selected.length})</h2>
    {selected.map(e => <div key={`${e.run.key}-${e.index}`} className="mt-4 border-t border-line pt-4"><Details entry={e} printable/></div>)}
  </section>
}

const initialFilters = { batch: '', verdict: '', range: '', model: '', issue: '', period: 'all', search: '' }
const mark = (label: string) => <span className="inline-block font-semibold text-accent">{label}</span>
const figures = (value: number) => new Intl.NumberFormat('en').format(value)

export default function Dashboard() {
  const [view, setView] = useState<View>('Overview')
  const [runs, setRuns] = useState<Run[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [filters, setFilters] = useState(initialFilters)
  const [showFilters, setShowFilters] = useState(false)
  const [trendMode, setTrendMode] = useState('Scores')
  const [modal, setModal] = useState<'new' | 'new-batch' | 'export' | null>(null)
  const [detail, setDetail] = useState<Entry | null>(null)
  const [created, setCreated] = useState<Run | null>(null)
  const [onlyFlagged, setOnlyFlagged] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const [reportRun, setReportRun] = useState('')
  const [scope, setScope] = useState<'demo' | 'workspace'>('workspace')
  const [now, setNow] = useState(0)
  async function load() {
    setLoading(true); setLoadError('')
    try {
      const response = await fetch('/api/evaluation', { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      setRuns(data.runs)
      if (data.runs.some((r: Run) => !r.demo)) setScope('workspace')
      setNow(Date.now())
    } catch (e) { setLoadError(e instanceof Error ? e.message : 'Could not load saved evaluations.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])
  const scoped = runs.filter(r => r.demo === (scope === 'demo'))
  const entries = scoped.flatMap(run => run.results.map((result, index) => ({ run, result, index })))
  const models = [...new Set(entries.map(e => e.result.model))].sort()
  const filtered = entries.filter(({ run, result }) => {
    if (filters.batch && run.key !== filters.batch) return false
    if (filters.verdict && result.verdict !== filters.verdict) return false
    if (filters.model && result.model !== filters.model) return false
    if (filters.period !== 'all' && new Date(run.date).getTime() < now - Number(filters.period) * 86400000) return false
    if (filters.range === 'high' && result.overall < 85 || filters.range === 'mid' && (result.overall < 60 || result.overall >= 85) || filters.range === 'low' && result.overall >= 60) return false
    if (filters.issue && !issues.find(i => i.label === filters.issue)?.test(result)) return false
    return !filters.search || `${result.question} ${result.response} ${run.name}`.toLowerCase().includes(filters.search.toLowerCase())
  })
  const results = filtered.map(e => e.result)
  const stats = results.length ? summarize(results) : emptySummary
  const trends = scoped.filter(r => r.mode === 'Batch').map(run => ({ run, stats: summarize(filtered.filter(e => e.run.key === run.key).map(e => e.result)) })).filter(t => t.stats.total).sort((a, b) => a.run.date.localeCompare(b.run.date))
  const reportEntries = reportRun ? entries.filter(e => e.run.key === reportRun) : filtered
  const reportRuns = scoped.filter(run => reportEntries.some(e => e.run.key === run.key))
  const activeFilters = Object.keys(initialFilters).filter(k => filters[k as keyof typeof filters] !== initialFilters[k as keyof typeof filters]).length
  const change = (key: keyof typeof filters, value: string) => setFilters(f => ({ ...f, [key]: value }))
  const drill = (key?: keyof typeof filters, value = '') => { if (key) change(key, value); setView('Evaluations'); if (key) setShowFilters(true) }
  const openExport = (key = '') => { setReportRun(key); setOnlyFlagged(false); setExportError(''); setModal('export') }
  async function download() {
    setExporting(true); setExportError('')
    try {
      const { makePDF } = await import('@/lib/evaluation-pdf')
      makePDF(reportEntries, reportRuns, onlyFlagged).save(`evalsignal-${new Date().toISOString().slice(0, 10)}.pdf`)
    } catch (error) { setExportError(error instanceof Error ? error.message : 'Download failed. Try Print / Save PDF.') }
    finally { setExporting(false) }
  }
  const selectScope = (next: typeof scope) => { setScope(next); setFilters(initialFilters); setCreated(null) }
  const save = (run: Run) => {
    setRuns(old => [run, ...old]); setCreated(run); setScope('workspace')
    setFilters({ ...initialFilters, batch: run.key }); setView(run.mode === 'Batch' ? 'Overview' : 'Evaluations'); setModal(null)
    if (run.mode === 'Single') setDetail({ run, result: run.results[0], index: 0 })
  }
  const top = scoped.find(r => r.key === filters.batch)
  const sectionTitle = view === 'Overview' ? 'Evaluation overview' : view === 'Evaluations' ? 'Evaluation results' : view === 'Reports' ? 'Evaluation reports' : 'Documentation'
  const intro = {
    Overview: 'Monitor AI response quality, verdicts, and scoring trends across evaluations.',
    Evaluations: 'Inspect saved runs, response-level scores, and the evidence behind each verdict.',
    Reports: 'Export a batch report or a summary of your current dashboard selection.',
    Documentation: 'Understand how evaluations are scored, stored, and exported.',
  }[view]

  return <>
    <div id="evaluation-app" className="min-h-screen bg-[#f7f7fc] font-sans text-ink lg:grid lg:grid-cols-[222px_minmax(0,1fr)]">
      <aside className="flex flex-col bg-[#17182c] px-4 py-4 text-white lg:sticky lg:top-0 lg:h-dvh lg:px-4 lg:py-6">
        <div className="flex items-center gap-3 px-2"><span className="grid size-10 place-items-center rounded-[11px] bg-[#6c57ee] shadow-[0_0_20px_#6c57ee45]"><Icon name="pulse" size={24}/></span><div className="font-display text-[22px] font-extrabold tracking-[-.055em]">Evalsignal<span className="text-[#a79aff]">.</span></div></div>
        <div className="mt-9 hidden px-2 text-xs font-bold tracking-[.16em] text-[#abaec5] uppercase lg:block">Workspace</div>
        <nav aria-label="Workspace" className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1">{nav.map(n => <button key={n.title} aria-current={view === n.title ? 'page' : undefined} onClick={() => setView(n.title)} className={`relative flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-semibold ${view === n.title ? 'bg-[#302b57] text-[#e3ddff]' : 'text-[#c3c5da] hover:bg-[#24253d] hover:text-white'}`}><Icon name={n.icon} size={17}/><span>{n.title}</span>{view === n.title && <span className="ml-auto hidden size-1.5 rounded-full bg-[#a48dff] lg:block"/>}</button>)}</nav>
        <div className="mt-auto hidden rounded-xl border border-[#353650] bg-[#202137] p-3 lg:block"><div className="flex items-center gap-2.5"><span className="grid size-8 place-items-center rounded-lg bg-[#302b57] text-[#c7baff]"><Icon name="spark" size={15}/></span><div><div className="text-sm font-semibold">Evaluation Lab</div><div className="mt-0.5 text-xs text-[#b8bad1]">Milestone 04</div></div></div></div>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-[65px] flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4 py-2 sm:px-7 xl:px-8">
          <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-muted">Workspace</span><span className="rotate-[-90deg] text-muted"><Icon name="chevron" size={13}/></span><strong>{view}</strong></div>
          <div className="flex items-center gap-2.5">{runs.some(r => r.demo) ? <label className="relative flex min-h-11 items-center gap-2 rounded-lg border border-line bg-[#fbfaff] pl-3 text-sm font-semibold text-muted"><span className={`size-2 rounded-full ${scope === 'demo' ? 'bg-[#9278ec]' : 'bg-[#18a57b]'}`}/><select aria-label="Data workspace" value={scope} onChange={e => selectScope(e.target.value as typeof scope)} className="min-h-11 appearance-none bg-transparent pr-8 text-ink"><option value="workspace">My evaluations</option><option value="demo">Demo dataset</option></select><span className="pointer-events-none absolute right-2.5"><Icon name="chevron" size={14}/></span></label> : <span className="flex items-center gap-2 rounded-lg border border-line bg-[#fbfaff] px-3 py-2 text-sm font-semibold"><span className="size-2 rounded-full bg-[#18a57b]"/>My evaluations</span>}<span aria-label="Evaluation Lab" className="hidden size-9 place-items-center rounded-full bg-[#ede8ff] text-sm font-bold text-accent sm:grid">EL</span></div>
        </header>
        <main id="main-workspace" className="mx-auto max-w-[1540px] space-y-[18px] px-4 py-5 sm:px-7 sm:py-7 xl:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><div className="mb-2.5 flex items-center gap-2 text-xs font-bold tracking-[.14em] text-accent uppercase"><Icon name="pulse" size={15}/> AI RESPONSE VALIDATION</div><h1 className="font-display text-[32px] leading-[1.12] font-extrabold tracking-[-.052em] sm:text-[38px]">{sectionTitle}</h1><p className="mt-2 text-sm leading-relaxed text-muted sm:text-[15px]">{intro}</p></div>
            <div className="flex flex-wrap gap-2"><button className={secondary} disabled={!filtered.length} onClick={() => openExport()}><Icon name="download" size={16}/>Export PDF</button><button className={primary} onClick={() => setModal('new')}><Icon name="plus" size={18}/>New evaluation</button></div>
          </div>
          {loadError && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fdecef] px-4 py-2 text-sm text-[#89213a]">{loadError}<button className={secondary} onClick={load}>Try again</button></div>}
          {created && <div role="status" className="rounded-xl border border-[#bae6d6] bg-[#e9f8f1] p-3 text-sm text-[#145941]"><strong>{created.name} saved.</strong> {created.results.length} evaluated, {created.errors.length} skipped.{created.errors.length > 0 && <ul className="list-disc pl-5">{created.errors.map(e => <li key={e.row}>Row {e.row}: {e.message}</li>)}</ul>}</div>}
          {(view === 'Overview' || view === 'Evaluations') && !loading && !loadError && !scoped.length && <section className={`${card} grid min-h-64 place-items-center p-6 text-center`}>
            <div className="max-w-md"><span className="mx-auto mb-4 grid size-12 place-items-center rounded-xl bg-[#eee9ff] text-accent"><Icon name="upload" size={22}/></span><h2 className="font-display text-xl font-extrabold">No evaluations yet</h2><p className="mt-2 text-sm leading-relaxed text-muted">Download the test CSV, upload it, and select Run evaluation. Your scores, charts, and response details will appear after the batch finishes.</p><div className="mt-5 flex flex-wrap justify-center gap-2"><a className={secondary} href="/evaluation-check.csv" download><Icon name="download" size={16}/>Download test CSV</a><button className={primary} onClick={() => setModal('new-batch')}><Icon name="upload" size={16}/>Upload CSV</button></div></div>
          </section>}
          {(view === 'Overview' || view === 'Evaluations') && (loading || scoped.length > 0) && <>
            <div className={`${card} px-3 py-2.5`}>
              <div className="flex flex-wrap items-center gap-2">
                <button className={`${secondary} ${showFilters ? 'border-[#b4aaf2] text-accent' : ''}`} aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}><Icon name="filter" size={17}/>Filters{activeFilters ? ` (${activeFilters})` : ''}</button>
                <span className="hidden h-6 border-l border-line sm:block"/>
                <select aria-label="Evaluation batch" className="min-h-11 w-auto max-w-[190px] rounded-lg border border-line bg-white px-3 text-sm font-semibold" value={filters.batch} onChange={e => change('batch', e.target.value)}><option value="">All evaluations</option>{scoped.map(r => <option key={r.key} value={r.key}>{r.name}</option>)}</select>
                <select aria-label="Verdict" className="min-h-11 w-auto max-w-[170px] rounded-lg border border-line bg-white px-3 text-sm font-semibold" value={filters.verdict} onChange={e => change('verdict', e.target.value)}><option value="">All verdicts</option>{verdicts.map(v => <option key={v}>{v}</option>)}</select>
                {!!activeFilters && <button onClick={() => setFilters(initialFilters)} className="min-h-11 px-2 text-sm font-semibold text-accent hover:underline">Clear filters</button>}
                <label className="relative flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white pl-3 text-sm font-semibold text-muted sm:ml-auto"><Icon name="calendar" size={17}/><select aria-label="Evaluation date range" value={filters.period} onChange={e => change('period', e.target.value)} className="min-h-11 bg-transparent pr-2 text-ink"><option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label>
              </div>
              {showFilters && <div className="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-2 xl:grid-cols-4">
                <select aria-label="Score range" className={field} value={filters.range} onChange={e => change('range', e.target.value)}><option value="">All score ranges</option><option value="high">85–100</option><option value="mid">60–84</option><option value="low">0–59</option></select>
                <select aria-label="AI source" className={field} value={filters.model} onChange={e => change('model', e.target.value)}><option value="">All AI sources</option>{models.map(m => <option key={m}>{m}</option>)}</select>
                <select aria-label="Evaluation issue" className={field} value={filters.issue} onChange={e => change('issue', e.target.value)}><option value="">All issues</option>{issues.map(i => <option key={i.label}>{i.label}</option>)}</select>
                <input className={field} aria-label="Search responses" placeholder="Search responses" value={filters.search} onChange={e => change('search', e.target.value)}/>
              </div>}
            </div>
            {top && <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted"><span><strong className="text-ink">{top.name}</strong> · {top.mode} · {top.results.length} saved · {top.errors.length} skipped</span><button className={secondary} onClick={() => openExport(top.key)}><Icon name="download" size={16}/>Export complete run</button></div>}
            {loading ? <div role="status" className={`${card} grid min-h-40 place-items-center p-5 text-sm text-muted`}>Loading saved evaluations…</div> : view === 'Overview' ? <>
              <div className="grid grid-cols-2 gap-3 min-[1120px]:grid-cols-4 xl:gap-4">
                <Stat title="Responses evaluated" value={figures(stats.total)} note={<>{mark(`${new Set(filtered.map(e => e.run.key)).size} runs`)} in this view</>} icon="layers" tint="bg-[#eee9ff] text-[#6249d6]" onClick={() => drill()}/>
                <Stat title="Average overall score" value={stats.total ? <>{fmt(stats.average)}<span className="ml-1 text-base tracking-normal text-muted">/ 100</span></> : '—'} note="Weighted across 4 dimensions" icon="target" tint="bg-[#e9edff] text-[#4d57bd]" onClick={() => drill()}/>
                <Stat title="Pass rate" value={stats.total ? `${stats.rates[0]}%` : '—'} note={<>{mark(`${stats.counts[0]} passed`)} out of {stats.total}</>} icon="check" tint="bg-[#e5f7ef] text-[#127a59]" onClick={() => drill('verdict', 'Pass')}/>
                <Stat title="Hallucination flags" value={figures(stats.flagged)} note={<>{mark(`${stats.claims} unsupported`)} claims</>} icon="alert" tint="bg-[#fff0e4] text-[#a6501d]" onClick={() => drill('issue', 'Unsupported claims')}/>
              </div>
              <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(270px,1fr)]"><Trend data={trends} mode={trendMode} onMode={setTrendMode} onBatch={k => change('batch', k)}/><VerdictChart stats={stats} select={v => drill('verdict', v)}/></div>
              <DimensionsPanel stats={stats} filter={v => drill('issue', v)}/>
              {models.length > 1 && <section className={`${card} p-5`}><CardTitle title="AI source comparison" subtitle={scope === 'demo' ? 'Synthetic answer sources for demonstration; not a benchmark of live models.' : 'Compare scored responses grouped by their submitted source.'}/><div className="mt-4 grid gap-3 sm:grid-cols-2">{models.map(m => {
                const s = summarize(results.filter(r => r.model === m))
                return <button key={m} className="rounded-lg border border-line p-3 text-left text-sm hover:border-[#b4aaf2]" onClick={() => drill('model', m)}><strong className="block">{m}</strong><span className="mt-1 block text-muted">{s.total} responses · {s.total ? `${fmt(s.average)} average · ${s.rates[0]}% pass` : 'No matching scores'} · {s.flagged} flagged</span>{!!s.total && <span className="mt-2 flex flex-wrap gap-2 text-muted">{shortDimensions.map((d, i) => <span key={d}>{d} {fmt(s.averages[i])}</span>)}</span>}</button>
              })}</div></section>}
              <Records entries={filtered} select={setDetail}/>
            </> : <Records entries={filtered} select={setDetail}/>}
          </>}
          {view === 'Reports' && <section className={`${card} p-5`}><CardTitle title="Saved evaluations" subtitle="Select a run to export its full report."/>
            {!scoped.length ? <p className="mt-4 text-sm text-muted">{loading ? 'Loading saved runs…' : 'No saved evaluations in this workspace.'}</p> : <div className="mt-4 divide-y divide-line">{scoped.map(r => <div key={r.key} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><strong>{r.name}</strong><p className="mt-1 text-sm text-muted">{r.mode} · {date(r.date)} · {r.results.length} evaluated · {r.errors.length} skipped</p></div><button className={secondary} onClick={() => openExport(r.key)}><Icon name="download" size={16}/>Export PDF</button></div>)}</div>}
          </section>}
          {view === 'Documentation' && <div className="grid gap-4 xl:grid-cols-2">
            {[
              ['Evaluation methodology', 'Scores range from 0 to 100. Relevance measures topic overlap; Accuracy and Hallucination Detection use exact normalized statement support; Completeness measures reference points covered. Pass is 85+, Needs Improvement is 60–84, and Fail is below 60 or a potential numeric contradiction.'],
              ['Reference retrieval', 'Supply a reference answer or let the evaluator select a matching entry from the bundled reference library. If evidence is unavailable, the row is skipped. Unsupported findings require review and are not proof of fabrication.'],
              ['Batch format', 'Upload a UTF-8 CSV with question and response headers, and optional model and reference columns. Use quotes for embedded commas or line breaks. Up to 200 rows are accepted and valid rows continue if another row fails.'],
              ['Data and reporting', 'Payload stores a snapshot of evaluated responses, evidence, scores and row failures. Download a PDF with recommendations, submission metadata and response-level evidence, or use the print dialog for wider character coverage.'],
            ].map(([title, text]) => <article key={title} className={`${card} p-5`}><h2 className="font-display text-lg font-extrabold">{title}</h2><p className="mt-2 text-sm leading-relaxed text-muted">{text}</p></article>)}
            <section className={`${card} space-y-3 p-5 xl:col-span-2`}><CardTitle title="Evaluation test file" subtitle="One CSV with eight synthetic responses from two sources."/><div className="flex flex-wrap gap-2"><a className={secondary} href="/evaluation-check.csv" download><Icon name="download" size={16}/>Download test CSV</a><a className={secondary} href="/milestone-4.md" download>Technical documentation</a></div></section>
          </div>}
          <footer className="flex flex-wrap justify-between gap-2 py-3 text-sm text-muted"><span>Evalsignal · Evaluation Lab</span><span>{scope === 'demo' ? 'Synthetic demonstration data' : 'Browser-scoped workspace'} · {rubric}</span></footer>
        </main>
      </div>
      {(modal === 'new' || modal === 'new-batch') && <Modal title="New evaluation" close={() => setModal(null)}><EvaluationForm onSave={save} initialMode={modal === 'new-batch' ? 'Batch' : 'Single'}/></Modal>}
      {detail && <Modal title="Response evaluation" close={() => setDetail(null)}><Details entry={detail}/><div className="mt-5 flex justify-end"><button className={secondary} onClick={() => { const key = detail.run.key; setDetail(null); openExport(key) }}><Icon name="download" size={16}/>Export run report</button></div></Modal>}
      {modal === 'export' && <Modal title="Export evaluation report" close={() => setModal(null)}><div className="space-y-4"><p className="text-sm text-muted">The report includes scores, verdicts, recommendations and evidence from saved evaluations.</p><label className="block space-y-1 text-sm font-semibold"><span>Report scope</span><select className={field} value={reportRun} onChange={e => setReportRun(e.target.value)}><option value="">Current dashboard selection</option>{scoped.map(r => <option key={r.key} value={r.key}>{r.name}</option>)}</select></label><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-accent" checked={onlyFlagged} onChange={e => setOnlyFlagged(e.target.checked)}/>Include detailed results only for flagged responses</label>{exportError && <p role="alert" className="rounded-lg bg-[#fdecef] p-3 text-sm text-[#89213a]">{exportError}</p>}<div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-muted">{reportEntries.length} responses in summary</span><div className="flex flex-wrap gap-2"><button className={secondary} disabled={!reportEntries.length} onClick={() => window.print()}>Print / Save PDF</button><button className={primary} disabled={!reportEntries.length || exporting} onClick={download}><Icon name="download" size={16}/>{exporting ? 'Preparing…' : 'Download PDF'}</button></div></div></div></Modal>}
    </div>
    {modal === 'export' && <PrintReport entries={reportEntries} runs={reportRuns} onlyFlagged={onlyFlagged}/>}
  </>
}
