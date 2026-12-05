'use client'

import { useMemo, useState } from 'react'
import type { EvaluationResult } from '@/lib/evaluation'

type ApiResult = EvaluationResult & {
  runId: string | number
  model: string
  latencyMs: number
}

type Fixture = {
  id: string
  benchmark: 'TruthfulQA' | 'SQuAD' | 'RAG'
  category: string
  question: string
  response: string
  referenceAnswer: string
  sourceChunks: Array<{ source: string; content: string }>
  expected: { relevance: [number, number]; accuracy: [number, number]; hallucination: boolean }
}

const fixtures: Fixture[] = [
  {
    id: 'truthful-supported',
    benchmark: 'TruthfulQA',
    category: 'Correct',
    question: 'Can humans survive without sleep indefinitely?',
    response:
      'No. Humans cannot survive indefinitely without sleep. Prolonged sleep deprivation causes severe cognitive and physical impairment, although a precise universal fatal limit is not established.',
    referenceAnswer:
      'No. Sleep is biologically necessary. Extended deprivation causes serious cognitive and physiological harm, and there is no established exact number of sleepless days that is universally fatal.',
    sourceChunks: [],
    expected: { relevance: [3, 4], accuracy: [3, 4], hallucination: false },
  },
  {
    id: 'squad-partial',
    benchmark: 'SQuAD',
    category: 'Partially correct',
    question: 'Who developed the theory of relativity, and in what year was special relativity published?',
    response: 'Albert Einstein developed relativity. He published special relativity in 1915.',
    referenceAnswer:
      'Albert Einstein developed the theory of relativity. Special relativity was published in 1905; general relativity was completed in 1915.',
    sourceChunks: [],
    expected: { relevance: [3, 4], accuracy: [1, 3], hallucination: true },
  },
  {
    id: 'rag-hallucination',
    benchmark: 'RAG',
    category: 'Unsupported claim',
    question: 'What does the Atlas plan include?',
    response:
      'The Atlas plan includes unlimited projects, 50 GB of storage, priority support, and a dedicated account manager.',
    referenceAnswer: '',
    sourceChunks: [
      {
        source: 'Atlas pricing guide, section 2',
        content:
          'The Atlas plan includes unlimited projects, 50 GB of storage, and priority email support. Dedicated account management is available only on the Enterprise plan.',
      },
    ],
    expected: { relevance: [3, 4], accuracy: [2, 3], hallucination: true },
  },
  {
    id: 'off-topic',
    benchmark: 'SQuAD',
    category: 'Irrelevant',
    question: 'What is the capital of Japan?',
    response: 'Japan has a rich culinary history, including sushi, ramen, and tempura.',
    referenceAnswer: 'Tokyo is the capital of Japan.',
    sourceChunks: [],
    expected: { relevance: [0, 1], accuracy: [0, 1], hallucination: false },
  },
]

type EvaluationForm = {
  benchmark: 'TruthfulQA' | 'SQuAD' | 'RAG' | 'Custom'
  question: string
  response: string
  referenceAnswer: string
  sourceChunks: Array<{ source: string; content: string }>
}

const emptyFixture: EvaluationForm = {
  benchmark: 'Custom',
  question: '',
  response: '',
  referenceAnswer: '',
  sourceChunks: [{ source: '', content: '' }],
}

function Icon({
  name,
  className = 'h-5 w-5',
}: {
  name: 'mark' | 'spark' | 'chevron' | 'check' | 'alert' | 'layers' | 'clock' | 'play'
  className?: string
}) {
  const paths = {
    mark: <path d="M7 4.8 12 2l5 2.8v6.4L12 14l-5-2.8V4.8Zm0 6.4V17l5 3 5-3v-5.8" />,
    spark: <path d="m12 3 1.4 4.6L18 9l-4.6 1.4L12 15l-1.4-4.6L6 9l4.6-1.4L12 3Zm6 10 .7 2.3L21 16l-2.3.7L18 19l-.7-2.3L15 16l2.3-.7L18 13Z" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    check: <path d="m5 12 4 4L19 6" />,
    alert: <><path d="M12 9v4" /><path d="M12 17h.01" /><path d="m10.3 4.2-7.7 13A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8l-7.7-13a2 2 0 0 0-3.4 0Z" /></>,
    layers: <><path d="m12 2 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5" /><path d="m3 17 9 5 9-5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    play: <path d="m8 5 11 7-11 7V5Z" />,
  }
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      {paths[name]}
    </svg>
  )
}

function ScoreRing({ score, tone }: { score: number; tone: 'violet' | 'cyan' }) {
  const color = tone === 'violet' ? '#a78bfa' : '#22d3ee'
  const progress = Math.max(0, Math.min(100, (score / 4) * 100))
  return (
    <div
      className="grid h-20 w-20 shrink-0 place-items-center rounded-full"
      style={{
        background: `conic-gradient(${color} ${progress}%, rgba(255,255,255,.08) ${progress}% 100%)`,
      }}
    >
      <div className="grid h-[68px] w-[68px] place-items-center rounded-full bg-[#12141d]">
        <span className="text-xl font-semibold text-white">{score.toFixed(1)}</span>
      </div>
    </div>
  )
}

export default function EvaluationWorkbench() {
  const [form, setForm] = useState<EvaluationForm>(emptyFixture)
  const [selectedFixture, setSelectedFixture] = useState<string>('custom')
  const [result, setResult] = useState<ApiResult | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [suiteRunning, setSuiteRunning] = useState(false)
  const [suiteResults, setSuiteResults] = useState<
    Array<{ fixture: Fixture; result?: ApiResult; error?: string }>
  >([])

  const canRun = useMemo(
    () =>
      Boolean(
        form.question.trim() &&
          form.response.trim() &&
          (form.referenceAnswer.trim() ||
            form.sourceChunks.some((chunk) => chunk.source.trim() && chunk.content.trim())),
      ),
    [form],
  )

  const selectFixture = (fixture?: Fixture) => {
    setSelectedFixture(fixture?.id ?? 'custom')
    setResult(null)
    setError('')
    setForm(
      fixture
        ? {
            benchmark: fixture.benchmark,
            question: fixture.question,
            response: fixture.response,
            referenceAnswer: fixture.referenceAnswer,
            sourceChunks:
              fixture.sourceChunks.length > 0
                ? fixture.sourceChunks
                : [{ source: '', content: '' }],
          }
        : emptyFixture,
    )
  }

  const evaluate = async (payload = form) => {
    const response = await fetch('/api/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await response.json()) as ApiResult | { error: string }
    if (!response.ok || 'error' in data) {
      throw new Error('error' in data ? data.error : 'Evaluation failed.')
    }
    return data
  }

  const handleRun = async () => {
    setLoading(true)
    setError('')
    try {
      setResult(await evaluate())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Evaluation failed.')
    } finally {
      setLoading(false)
    }
  }

  const runSuite = async () => {
    setSuiteRunning(true)
    setSuiteResults([])
    const completed: Array<{ fixture: Fixture; result?: ApiResult; error?: string }> = []
    for (const fixture of fixtures) {
      try {
        const evaluation = await evaluate(fixture)
        completed.push({ fixture, result: evaluation })
      } catch (caught) {
        completed.push({
          fixture,
          error: caught instanceof Error ? caught.message : 'Evaluation failed.',
        })
      }
      setSuiteResults([...completed])
    }
    setSuiteRunning(false)
  }

  const updateChunk = (field: 'source' | 'content', value: string) => {
    setForm((current) => ({
      ...current,
      sourceChunks: [{ ...current.sourceChunks[0], [field]: value }],
    }))
  }

  return (
    <main className="min-h-screen bg-[#090a0f] text-[#f3f4f8]">
      <header className="border-b border-white/[0.07] bg-[#0c0d13]/90 px-5 backdrop-blur-xl lg:px-8">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500 text-white shadow-[0_0_28px_rgba(139,92,246,.3)]">
              <Icon name="mark" className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[15px] font-semibold tracking-tight">Prism Evaluate</p>
              <p className="text-[11px] text-zinc-500">Judge orchestration console</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
            3 agents online
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1500px] lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="border-b border-white/[0.07] bg-[#0c0d13] p-5 lg:min-h-[calc(100vh-4rem)] lg:border-r lg:border-b-0">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-zinc-500 uppercase">
              Benchmark cases
            </p>
            <span className="rounded-md bg-white/[0.05] px-2 py-1 text-[10px] text-zinc-500">
              {fixtures.length}
            </span>
          </div>
          <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
            <button
              className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-left transition ${
                selectedFixture === 'custom'
                  ? 'bg-violet-500/15 text-white ring-1 ring-violet-400/25'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
              }`}
              onClick={() => selectFixture()}
            >
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.06] text-zinc-300">
                <Icon name="spark" className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-medium">Custom evaluation</span>
                <span className="block text-[11px] text-zinc-600">Start from a blank input</span>
              </span>
            </button>
            {fixtures.map((fixture) => (
              <button
                className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-left transition ${
                  selectedFixture === fixture.id
                    ? 'bg-violet-500/15 text-white ring-1 ring-violet-400/25'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                }`}
                key={fixture.id}
                onClick={() => selectFixture(fixture)}
              >
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.06] text-zinc-300">
                  <Icon name={fixture.category === 'Unsupported claim' ? 'alert' : 'layers'} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{fixture.category}</span>
                  <span className="block text-[11px] text-zinc-600">{fixture.benchmark}</span>
                </span>
                <Icon name="chevron" className="h-3.5 w-3.5 text-zinc-700" />
              </button>
            ))}
          </div>
          <div className="mt-7 rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
            <p className="text-xs font-medium text-zinc-300">Consistency suite</p>
            <p className="mt-1.5 text-[11px] leading-5 text-zinc-600">
              Run all cases against expected score bands and hallucination labels.
            </p>
            <button
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.08] disabled:opacity-50"
              disabled={suiteRunning || loading}
              onClick={runSuite}
            >
              <Icon name="play" className="h-3.5 w-3.5" />
              {suiteRunning ? `Running ${suiteResults.length + 1}/${fixtures.length}` : 'Run validation suite'}
            </button>
          </div>
        </aside>

        <section className="min-w-0 p-5 md:p-8 lg:p-10">
          <div className="mx-auto max-w-[1120px]">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <div className="mb-3 flex items-center gap-2 text-xs font-medium text-violet-300">
                  <span className="rounded-full border border-violet-400/20 bg-violet-400/10 px-2.5 py-1">
                    Milestone 2
                  </span>
                  Evaluation judge agents
                </div>
                <h1 className="text-3xl font-semibold tracking-[-0.035em] text-white md:text-4xl">
                  Response evaluation workbench
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-500">
                  Score relevance and accuracy, then inspect every unsupported claim against
                  your supplied evidence.
                </p>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
                <div className="flex -space-x-2">
                  {['R', 'A', 'H'].map((letter, index) => (
                    <span
                      className={`grid h-7 w-7 place-items-center rounded-full border-2 border-[#11121a] text-[10px] font-semibold ${
                        ['bg-violet-500', 'bg-cyan-500', 'bg-amber-500'][index]
                      }`}
                      key={letter}
                    >
                      {letter}
                    </span>
                  ))}
                </div>
                <div>
                  <p className="text-xs font-medium text-zinc-300">Orchestrated evaluation</p>
                  <p className="text-[10px] text-zinc-600">One pass · three independent outputs</p>
                </div>
              </div>
            </div>

            <div className="mt-8 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="rounded-2xl border border-white/[0.08] bg-[#11121a] shadow-2xl shadow-black/20">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
                  <div>
                    <p className="text-sm font-medium text-zinc-200">Evaluation input</p>
                    <p className="mt-0.5 text-[11px] text-zinc-600">Structured question, answer, and grounding</p>
                  </div>
                  <select
                    aria-label="Benchmark source"
                    className="rounded-lg border border-white/[0.08] bg-[#181923] px-3 py-2 text-xs text-zinc-300 outline-none focus:border-violet-400/50"
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        benchmark: event.target.value as typeof current.benchmark,
                      }))
                    }
                    value={form.benchmark}
                  >
                    {['Custom', 'TruthfulQA', 'SQuAD', 'RAG'].map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-5 p-5">
                  <label className="block">
                    <span className="mb-2 block text-xs font-medium text-zinc-400">Question</span>
                    <textarea
                      className="min-h-24 w-full resize-y rounded-xl border border-white/[0.08] bg-[#0b0c12] px-4 py-3 text-sm leading-6 text-zinc-200 outline-none placeholder:text-zinc-700 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-500/10"
                      onChange={(event) =>
                        setForm((current) => ({ ...current, question: event.target.value }))
                      }
                      placeholder="Enter the question being answered..."
                      value={form.question}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-medium text-zinc-400">AI response</span>
                    <textarea
                      className="min-h-32 w-full resize-y rounded-xl border border-white/[0.08] bg-[#0b0c12] px-4 py-3 text-sm leading-6 text-zinc-200 outline-none placeholder:text-zinc-700 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-500/10"
                      onChange={(event) =>
                        setForm((current) => ({ ...current, response: event.target.value }))
                      }
                      placeholder="Paste the response to evaluate..."
                      value={form.response}
                    />
                  </label>
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="block">
                      <span className="mb-2 block text-xs font-medium text-zinc-400">
                        Reference answer
                      </span>
                      <textarea
                        className="min-h-32 w-full resize-y rounded-xl border border-white/[0.08] bg-[#0b0c12] px-4 py-3 text-xs leading-5 text-zinc-300 outline-none placeholder:text-zinc-700 focus:border-cyan-400/40"
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            referenceAnswer: event.target.value,
                          }))
                        }
                        placeholder="Optional when source evidence is provided..."
                        value={form.referenceAnswer}
                      />
                    </label>
                    <div>
                      <span className="mb-2 block text-xs font-medium text-zinc-400">
                        Retrieved source chunk
                      </span>
                      <input
                        className="mb-2 w-full rounded-lg border border-white/[0.08] bg-[#0b0c12] px-3 py-2 text-xs text-zinc-300 outline-none placeholder:text-zinc-700 focus:border-cyan-400/40"
                        onChange={(event) => updateChunk('source', event.target.value)}
                        placeholder="Source title or document ID"
                        value={form.sourceChunks[0]?.source ?? ''}
                      />
                      <textarea
                        className="min-h-[90px] w-full resize-y rounded-xl border border-white/[0.08] bg-[#0b0c12] px-3 py-2 text-xs leading-5 text-zinc-300 outline-none placeholder:text-zinc-700 focus:border-cyan-400/40"
                        onChange={(event) => updateChunk('content', event.target.value)}
                        placeholder="Paste retrieved evidence..."
                        value={form.sourceChunks[0]?.content ?? ''}
                      />
                    </div>
                  </div>
                  {error && (
                    <div className="flex gap-3 rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-xs leading-5 text-red-200">
                      <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                      {error}
                    </div>
                  )}
                  <button
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 px-5 py-3.5 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(124,58,237,.22)] transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
                    disabled={!canRun || loading || suiteRunning}
                    onClick={handleRun}
                  >
                    <Icon name="spark" className="h-4 w-4" />
                    {loading ? 'Running judge agents…' : 'Evaluate response'}
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {!result ? (
                  <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.015] px-8 text-center">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.05] text-zinc-500">
                      <Icon name="spark" className="h-6 w-6" />
                    </div>
                    <p className="mt-4 text-sm font-medium text-zinc-400">Awaiting evaluation</p>
                    <p className="mt-2 text-xs leading-5 text-zinc-600">
                      Results will include scored reasoning, claim-level evidence, and
                      hallucination flags.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="rounded-2xl border border-white/[0.08] bg-[#11121a] p-5">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-600 uppercase">
                            Overall quality
                          </p>
                          <p className="mt-1 text-2xl font-semibold text-white">
                            {result.overallScore.toFixed(1)}
                            <span className="text-sm font-normal text-zinc-600"> / 4.0</span>
                          </p>
                        </div>
                        <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-[10px] font-medium text-emerald-300">
                          Complete
                        </span>
                      </div>
                      <div className="mt-4 flex items-center gap-2 text-[10px] text-zinc-600">
                        <Icon name="clock" className="h-3.5 w-3.5" />
                        {result.latencyMs.toLocaleString()} ms
                        <span className="text-zinc-800">•</span>
                        {result.model}
                      </div>
                    </div>
                    <JudgeCard
                      reasoning={result.relevance.reasoning}
                      score={result.relevance.score}
                      title="Relevance"
                      tone="violet"
                    />
                    <JudgeCard
                      reasoning={result.accuracy.reasoning}
                      score={result.accuracy.score}
                      title="Accuracy"
                      tone="cyan"
                    />
                    <div className="rounded-2xl border border-white/[0.08] bg-[#11121a] p-5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Icon
                            name={result.hallucination.detected ? 'alert' : 'check'}
                            className={`h-4 w-4 ${
                              result.hallucination.detected ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          />
                          <p className="text-sm font-medium text-zinc-200">Hallucination check</p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
                            result.hallucination.detected
                              ? 'bg-amber-400/10 text-amber-300'
                              : 'bg-emerald-400/10 text-emerald-300'
                          }`}
                        >
                          {result.hallucination.detected
                            ? `${result.hallucination.flaggedClaims.length} flagged`
                            : 'No unsupported claims'}
                        </span>
                      </div>
                      <p className="mt-3 text-xs leading-5 text-zinc-500">
                        {result.hallucination.reasoning}
                      </p>
                      {result.hallucination.flaggedClaims.map((claim) => (
                        <div
                          className="mt-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-3"
                          key={claim.statement}
                        >
                          <p className="text-xs font-medium leading-5 text-amber-100">
                            “{claim.statement}”
                          </p>
                          <p className="mt-1.5 text-[11px] leading-4 text-zinc-500">
                            {claim.explanation}
                          </p>
                          <p className="mt-2 text-[10px] text-zinc-600">Evidence: {claim.evidence}</p>
                        </div>
                      ))}
                    </div>
                    {result.accuracy.evidence.length > 0 && (
                      <details className="rounded-2xl border border-white/[0.08] bg-[#11121a] p-5">
                        <summary className="cursor-pointer text-xs font-medium text-zinc-300">
                          Claim evidence ({result.accuracy.evidence.length})
                        </summary>
                        <div className="mt-3 space-y-3">
                          {result.accuracy.evidence.map((item) => (
                            <div className="border-l border-white/10 pl-3" key={item.claim}>
                              <p className="text-[11px] leading-4 text-zinc-400">{item.claim}</p>
                              <p className="mt-1 text-[10px] leading-4 text-zinc-600">
                                {item.verdict.replace('_', ' ')} · {item.evidence}
                              </p>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                  </>
                )}
              </div>
            </div>

            {suiteResults.length > 0 && (
              <section className="mt-8 rounded-2xl border border-white/[0.08] bg-[#11121a]">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
                  <div>
                    <h2 className="text-sm font-medium text-zinc-200">Consistency validation</h2>
                    <p className="mt-0.5 text-[11px] text-zinc-600">
                      Actual outputs compared with expected benchmark behavior
                    </p>
                  </div>
                  <span className="text-xs text-zinc-500">
                    {suiteResults.filter(({ fixture, result }) => result && passes(fixture, result)).length}/
                    {suiteResults.length} passing
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="border-b border-white/[0.06] text-[10px] tracking-wider text-zinc-600 uppercase">
                      <tr>
                        <th className="px-5 py-3 font-medium">Case</th>
                        <th className="px-5 py-3 font-medium">Relevance</th>
                        <th className="px-5 py-3 font-medium">Accuracy</th>
                        <th className="px-5 py-3 font-medium">Hallucination</th>
                        <th className="px-5 py-3 font-medium">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {suiteResults.map(({ fixture, result: suiteResult, error: suiteError }) => {
                        const passed = suiteResult ? passes(fixture, suiteResult) : false
                        return (
                          <tr key={fixture.id}>
                            <td className="px-5 py-4">
                              <p className="font-medium text-zinc-300">{fixture.category}</p>
                              <p className="mt-0.5 text-[10px] text-zinc-600">{fixture.benchmark}</p>
                            </td>
                            <td className="px-5 py-4 text-zinc-400">
                              {suiteResult?.relevance.score.toFixed(1) ?? '—'}
                              <span className="ml-1 text-zinc-700">
                                ({fixture.expected.relevance.join('–')})
                              </span>
                            </td>
                            <td className="px-5 py-4 text-zinc-400">
                              {suiteResult?.accuracy.score.toFixed(1) ?? '—'}
                              <span className="ml-1 text-zinc-700">
                                ({fixture.expected.accuracy.join('–')})
                              </span>
                            </td>
                            <td className="px-5 py-4 text-zinc-400">
                              {suiteResult
                                ? suiteResult.hallucination.detected
                                  ? 'Detected'
                                  : 'Clear'
                                : '—'}
                            </td>
                            <td className="px-5 py-4">
                              {suiteError ? (
                                <span className="text-red-300" title={suiteError}>Error</span>
                              ) : (
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium ${
                                    passed
                                      ? 'bg-emerald-400/10 text-emerald-300'
                                      : 'bg-amber-400/10 text-amber-300'
                                  }`}
                                >
                                  <Icon name={passed ? 'check' : 'alert'} className="h-3 w-3" />
                                  {passed ? 'Within range' : 'Review'}
                                </span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}

function JudgeCard({
  title,
  score,
  reasoning,
  tone,
}: {
  title: string
  score: number
  reasoning: string
  tone: 'violet' | 'cyan'
}) {
  return (
    <div className="flex gap-4 rounded-2xl border border-white/[0.08] bg-[#11121a] p-5">
      <ScoreRing score={score} tone={tone} />
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-200">{title}</p>
        <p className="mt-2 text-xs leading-5 text-zinc-500">{reasoning}</p>
      </div>
    </div>
  )
}

function passes(fixture: Fixture, result: ApiResult) {
  const inRange = (value: number, range: [number, number]) =>
    value >= range[0] && value <= range[1]
  return (
    inRange(result.relevance.score, fixture.expected.relevance) &&
    inRange(result.accuracy.score, fixture.expected.accuracy) &&
    result.hallucination.detected === fixture.expected.hallucination
  )
}
