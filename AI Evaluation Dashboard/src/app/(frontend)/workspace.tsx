'use client'

import { useMemo, useState, useTransition } from 'react'
import { evaluateBatch, evaluateOne } from './actions'
import type { DimensionResult, EvaluationInput, EvaluationResult, Verdict } from '@/lib/evaluation'

type BatchRow = {
  input: EvaluationInput
  result?: EvaluationResult
  error?: string
}

const DEMO: EvaluationInput = {
  question:
    'Explain why retrieval-augmented generation improves answer reliability and identify two limitations.',
  aiResponse:
    'Retrieval-augmented generation grounds a model response in selected documents, making claims easier to verify and reducing reliance on model memory. Its quality still depends on retrieval relevance, and outdated or contradictory source documents can produce weak answers.',
  referenceAnswer:
    'RAG retrieves relevant external evidence before generation. It can improve factual grounding, freshness, and traceability. Limitations include retrieval failures, poor source quality, stale evidence, context-window constraints, and added latency.',
}

function Icon({ name, className = 'h-5 w-5' }: { name: string; className?: string }) {
  const paths: Record<string, React.ReactNode> = {
    spark: (
      <path d="m12 3 1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3Zm-6 11 .9 2.1L9 17l-2.1.9L6 20l-.9-2.1L3 17l2.1-.9L6 14Z" />
    ),
    upload: <path d="M12 16V4m0 0L7 9m5-5 5 5M5 14v5h14v-5" />,
    check: <path d="m5 12 4 4L19 6" />,
    alert: (
      <path d="M12 9v4m0 4h.01M10.3 3.8 2.6 17.1A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.9L13.7 3.8a2 2 0 0 0-3.4 0Z" />
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
  }
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

function verdictTone(verdict: Verdict) {
  if (verdict === 'Pass') return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  if (verdict === 'Fail') return 'bg-rose-50 text-rose-700 ring-rose-200'
  return 'bg-amber-50 text-amber-700 ring-amber-200'
}

function scoreTone(score: number) {
  if (score >= 80) return { bar: 'bg-emerald-500', text: 'text-emerald-700', soft: 'bg-emerald-50' }
  if (score >= 60) return { bar: 'bg-amber-500', text: 'text-amber-700', soft: 'bg-amber-50' }
  return { bar: 'bg-rose-500', text: 'text-rose-700', soft: 'bg-rose-50' }
}

function DimensionCard({
  title,
  subtitle,
  dimension,
}: {
  title: string
  subtitle: string
  dimension: DimensionResult
}) {
  const tone = scoreTone(dimension.score)
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,.04)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold text-slate-900">{title}</h3>
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        </div>
        <div
          className={`rounded-xl px-3 py-2 text-xl font-semibold tabular-nums ${tone.soft} ${tone.text}`}
        >
          {dimension.score}
        </div>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${tone.bar}`}
          style={{ width: `${dimension.score}%` }}
        />
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-600">{dimension.reasoning}</p>
      {dimension.evidence.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Evidence
          </p>
          <ul className="mt-2 space-y-1.5 text-xs leading-5 text-slate-600">
            {dimension.evidence.slice(0, 3).map((item) => (
              <li key={item} className="flex gap-2">
                <span className="text-indigo-400">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  )
}

function ResultView({ result }: { result: EvaluationResult }) {
  return (
    <section className="space-y-5">
      <div className="overflow-hidden rounded-2xl bg-slate-950 text-white shadow-xl shadow-slate-900/10">
        <div className="grid gap-7 p-6 md:grid-cols-[1fr_auto] md:p-8">
          <div>
            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${verdictTone(result.verdict)}`}
              >
                {result.verdict}
              </span>
              <span className="font-mono text-xs text-slate-400">{result.responseIdentifier}</span>
              <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                {result.evaluationMethod === 'openai' ? 'OpenAI judges' : 'Fallback scoring'}
              </span>
            </div>
            <h2 className="mt-5 max-w-2xl text-xl font-semibold leading-snug md:text-2xl">
              {result.summary}
            </h2>
            <p className="mt-3 text-sm text-slate-400">
              Weighted model: Accuracy 30% · Relevance 25% · Completeness 25% · Hallucination safety
              20%
            </p>
          </div>
          <div className="flex min-w-32 items-center justify-center rounded-2xl border border-white/10 bg-white/[.06] px-7 py-5">
            <div className="text-center">
              <div className="text-4xl font-semibold tabular-nums">{result.overallScore}</div>
              <div className="mt-1 text-xs uppercase tracking-widest text-slate-400">Overall</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <DimensionCard
          title="Relevance"
          subtitle="Alignment with the user’s intent"
          dimension={result.relevance}
        />
        <DimensionCard
          title="Accuracy"
          subtitle="Agreement with supplied evidence"
          dimension={result.accuracy}
        />
        <DimensionCard
          title="Hallucination safety"
          subtitle="Higher means fewer unsupported claims"
          dimension={result.hallucination}
        />
        <DimensionCard
          title="Completeness"
          subtitle="Coverage of requirements and sub-questions"
          dimension={result.completeness}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-rose-50 text-rose-600">
              <Icon name="alert" className="h-4 w-4" />
            </span>
            Flagged claims
          </h3>
          {result.hallucination.flaggedClaims.length ? (
            <ul className="mt-4 space-y-3">
              {result.hallucination.flaggedClaims.map((claim) => (
                <li
                  key={claim}
                  className="rounded-xl bg-rose-50/70 px-4 py-3 text-sm leading-6 text-rose-900"
                >
                  {claim}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500">No unsupported claims were identified.</p>
          )}
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-50 text-amber-600">
              <Icon name="alert" className="h-4 w-4" />
            </span>
            Missing aspects
          </h3>
          {result.completeness.missingAspects.length ? (
            <ul className="mt-4 space-y-3">
              {result.completeness.missingAspects.map((item) => (
                <li
                  key={item}
                  className="rounded-xl bg-amber-50/70 px-4 py-3 text-sm leading-6 text-amber-950"
                >
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 flex items-center gap-2 text-sm text-emerald-700">
              <Icon name="check" className="h-4 w-4" />
              All identified requirements were addressed.
            </p>
          )}
        </article>
      </div>
    </section>
  )
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"'
        i++
      } else quoted = !quoted
    } else if (char === ',' && !quoted) {
      row.push(field)
      field = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      field = ''
      if (row.some((cell) => cell.trim())) rows.push(row)
      row = []
    } else field += char
  }
  row.push(field)
  if (row.some((cell) => cell.trim())) rows.push(row)
  return rows
}

export function EvaluationWorkspace() {
  const [mode, setMode] = useState<'single' | 'batch'>('single')
  const [form, setForm] = useState<EvaluationInput>(DEMO)
  const [result, setResult] = useState<EvaluationResult | null>(null)
  const [rows, setRows] = useState<BatchRow[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [notice, setNotice] = useState('')
  const [isPending, startTransition] = useTransition()

  const evaluated = rows.filter((row) => row.result)
  const stats = useMemo(() => {
    if (!evaluated.length) return null
    const results = evaluated.map((row) => row.result!)
    const average = (key: 'overallScore') =>
      Math.round(results.reduce((sum, item) => sum + item[key], 0) / results.length)
    return {
      average: average('overallScore'),
      pass: results.filter((item) => item.verdict === 'Pass').length,
      improve: results.filter((item) => item.verdict === 'Needs Improvement').length,
      fail: results.filter((item) => item.verdict === 'Fail').length,
      hallucinations: results.reduce(
        (sum, item) => sum + item.hallucination.flaggedClaims.length,
        0,
      ),
    }
  }, [evaluated])

  const submitSingle = () => {
    setNotice('')
    startTransition(async () => {
      const response = await evaluateOne(form)
      if (response.ok) setResult(response.result)
      else setNotice(response.error)
    })
  }

  const loadCsv = async (file?: File) => {
    if (!file) return
    setNotice('')
    if (!file.name.toLowerCase().endsWith('.csv') || file.size > 2_000_000) {
      setNotice('Choose a CSV file smaller than 2 MB.')
      return
    }
    const parsed = parseCsv(await file.text())
    const headers = parsed[0]?.map((header) =>
      header
        .trim()
        .toLowerCase()
        .replace(/[\s_-]+/g, ''),
    )
    const index = (names: string[]) => headers?.findIndex((header) => names.includes(header)) ?? -1
    const question = index(['question'])
    const aiResponse = index(['airesponse', 'response', 'answer'])
    const reference = index(['referenceanswer', 'reference'])
    const source = index(['sourceinformation', 'source', 'sources'])
    const identifier = index(['responseidentifier', 'id', 'identifier'])
    if (question < 0 || aiResponse < 0) {
      setNotice('CSV must include question and ai_response columns.')
      return
    }
    const nextRows = parsed
      .slice(1)
      .map((cells, rowIndex): BatchRow => {
        const input = {
          responseIdentifier: identifier >= 0 ? cells[identifier]?.trim() : `ROW-${rowIndex + 1}`,
          question: cells[question]?.trim() ?? '',
          aiResponse: cells[aiResponse]?.trim() ?? '',
          referenceAnswer: reference >= 0 ? cells[reference]?.trim() : undefined,
          sourceInformation: source >= 0 ? cells[source]?.trim() : undefined,
        }
        return {
          input,
          error: !input.question || !input.aiResponse ? 'Missing required field' : undefined,
        }
      })
      .slice(0, 100)
    setRows(nextRows)
    setSelected(null)
  }

  const runBatch = () => {
    const valid = rows.filter((row) => !row.error).map((row) => row.input)
    startTransition(async () => {
      const response = await evaluateBatch(valid)
      let cursor = 0
      setRows((current) =>
        current.map((row) => {
          if (row.error) return row
          const outcome = response.results[cursor++]
          return outcome?.ok
            ? { ...row, result: outcome.result }
            : { ...row, error: outcome?.error ?? 'Evaluation failed' }
        }),
      )
    })
  }

  return (
    <main className="min-h-screen bg-[#f6f7fb] text-slate-900">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
              <Icon name="spark" />
            </div>
            <div>
              <p className="font-semibold tracking-tight">Evalence</p>
              <p className="text-[11px] text-slate-500">Response quality intelligence</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Orchestrator online
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-5 py-8 md:px-8 md:py-10">
        <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-semibold text-indigo-600">Evaluation workspace</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
              Inspect every dimension of an answer.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
              Run a single assessment or evaluate up to 100 CSV records with consistent weighted
              scoring and persisted results.
            </p>
          </div>
          <div className="inline-flex self-start rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {(['single', 'batch'] as const).map((item) => (
              <button
                key={item}
                onClick={() => setMode(item)}
                className={`rounded-lg px-4 py-2 text-sm font-medium capitalize transition ${mode === item ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
              >
                {item} evaluation
              </button>
            ))}
          </div>
        </div>

        {mode === 'single' ? (
          <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
            <aside className="self-start rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:sticky xl:top-6">
              <div className="mb-5">
                <h2 className="font-semibold">Submission</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Reference material is optional but improves grounding.
                </p>
              </div>
              <div className="space-y-4">
                {[
                  ['question', 'Question', 'What should the answer address?', 4],
                  ['aiResponse', 'AI response', 'Paste the response to evaluate', 7],
                  ['referenceAnswer', 'Reference answer', 'Optional expected answer', 5],
                  ['sourceInformation', 'Source information', 'Optional RAG chunks or evidence', 4],
                ].map(([key, label, placeholder, size]) => (
                  <label key={String(key)} className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                      {label}
                    </span>
                    <textarea
                      value={(form[key as keyof EvaluationInput] as string) ?? ''}
                      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                      rows={Number(size)}
                      placeholder={String(placeholder)}
                      className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-sm leading-6 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                    />
                  </label>
                ))}
              </div>
              {notice && (
                <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {notice}
                </p>
              )}
              <button
                onClick={submitSingle}
                disabled={isPending}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
              >
                <Icon name="spark" className="h-4 w-4" />
                {isPending ? 'Evaluating…' : 'Run evaluation'}
              </button>
            </aside>
            <div>
              {result ? (
                <ResultView result={result} />
              ) : (
                <div className="grid min-h-[520px] place-items-center rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center">
                  <div>
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-500">
                      <Icon name="spark" className="h-7 w-7" />
                    </div>
                    <h2 className="mt-5 font-semibold">Ready to evaluate</h2>
                    <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                      Submit an answer to see dimension scores, supporting evidence, omissions,
                      flagged claims, and the weighted verdict.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div>
                  <h2 className="font-semibold">Batch CSV</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Required: <code>question</code>, <code>ai_response</code>. Optional:{' '}
                    <code>id</code>, <code>reference_answer</code>, <code>source_information</code>.
                  </p>
                </div>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100">
                  <Icon name="upload" className="h-4 w-4" />
                  Upload CSV
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={(event) => loadCsv(event.target.files?.[0])}
                  />
                </label>
              </div>
              {notice && (
                <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {notice}
                </p>
              )}
            </div>

            {stats && (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                {[
                  ['Average score', stats.average],
                  ['Pass', stats.pass],
                  ['Needs improvement', stats.improve],
                  ['Fail', stats.fail],
                  ['Flagged claims', stats.hallucinations],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
                  </div>
                ))}
              </div>
            )}

            {rows.length > 0 && (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                  <div>
                    <h3 className="font-semibold">{rows.length} records</h3>
                    <p className="text-xs text-slate-500">
                      {rows.filter((row) => row.error).length} invalid or failed
                    </p>
                  </div>
                  <button
                    onClick={runBatch}
                    disabled={isPending || !rows.some((row) => !row.error && !row.result)}
                    className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                  >
                    {isPending ? 'Processing…' : 'Evaluate valid records'}
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[800px] text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Response</th>
                        <th className="px-4 py-3">Rel.</th>
                        <th className="px-4 py-3">Acc.</th>
                        <th className="px-4 py-3">Hall.</th>
                        <th className="px-4 py-3">Comp.</th>
                        <th className="px-4 py-3">Overall</th>
                        <th className="px-4 py-3">Verdict</th>
                        <th className="px-4 py-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((row, index) => (
                        <tr
                          key={`${row.input.responseIdentifier}-${index}`}
                          className="hover:bg-slate-50/70"
                        >
                          <td className="max-w-sm px-5 py-4">
                            <p className="font-medium text-slate-900">
                              {row.input.responseIdentifier}
                            </p>
                            <p className="mt-1 truncate text-xs text-slate-500">
                              {row.input.question}
                            </p>
                            {row.error && <p className="mt-1 text-xs text-rose-600">{row.error}</p>}
                          </td>
                          {(
                            ['relevance', 'accuracy', 'hallucination', 'completeness'] as const
                          ).map((key) => (
                            <td key={key} className="px-4 py-4 font-medium tabular-nums">
                              {row.result?.[key].score ?? '—'}
                            </td>
                          ))}
                          <td className="px-4 py-4 font-semibold tabular-nums">
                            {row.result?.overallScore ?? '—'}
                          </td>
                          <td className="px-4 py-4">
                            {row.result && (
                              <span
                                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${verdictTone(row.result.verdict)}`}
                              >
                                {row.result.verdict}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <button
                              disabled={!row.result}
                              onClick={() => setSelected(index)}
                              aria-label={`Inspect ${row.input.responseIdentifier}`}
                              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-20"
                            >
                              <Icon name="chevron" className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {selected !== null && rows[selected]?.result && (
              <ResultView result={rows[selected].result!} />
            )}
          </section>
        )}
      </div>
    </main>
  )
}
