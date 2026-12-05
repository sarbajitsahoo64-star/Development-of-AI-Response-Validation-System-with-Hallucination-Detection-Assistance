'use server'

import config from '@payload-config'
import { getPayload } from 'payload'
import type { EvaluationInput, EvaluationResult } from '@/lib/evaluation'
import { evaluateWithOpenAI } from '@/lib/openai-evaluation'

type ActionResult =
  | { ok: true; result: EvaluationResult }
  | { ok: false; error: string; responseIdentifier?: string }

function validate(input: EvaluationInput) {
  const question = input.question?.trim()
  const aiResponse = input.aiResponse?.trim()
  if (!question || !aiResponse) return 'Question and AI response are required.'
  if (question.length > 10_000 || aiResponse.length > 40_000)
    return 'This record exceeds the text limit.'
  return null
}

async function persistEvaluation(
  input: EvaluationInput,
  mode: 'single' | 'batch',
  batchIdentifier?: string,
): Promise<ActionResult> {
  const error = validate(input)
  if (error) return { ok: false, error, responseIdentifier: input.responseIdentifier }

  const result = await evaluateWithOpenAI(input)
  const payload = await getPayload({ config })

  try {
    await payload.create({
      collection: 'evaluation-runs',
      // Public API creation is denied. This trusted action validates input,
      // computes the result server-side, and stores only that computed result.
      overrideAccess: true,
      data: {
        responseIdentifier: result.responseIdentifier,
        mode,
        batchIdentifier,
        status: 'completed',
        question: result.question,
        aiResponse: result.aiResponse,
        referenceAnswer: input.referenceAnswer?.trim(),
        sourceInformation: input.sourceInformation?.trim(),
        relevanceScore: result.relevance.score,
        accuracyScore: result.accuracy.score,
        hallucinationScore: result.hallucination.score,
        completenessScore: result.completeness.score,
        overallScore: result.overallScore,
        verdict: result.verdict,
        summary: result.summary,
        majorIssues: result.majorIssues,
        result,
      },
    })
    return { ok: true, result }
  } catch {
    return {
      ok: false,
      error: 'Evaluation could not be stored. Please retry this record.',
      responseIdentifier: result.responseIdentifier,
    }
  }
}

export async function evaluateOne(input: EvaluationInput): Promise<ActionResult> {
  return persistEvaluation(input, 'single')
}

export async function evaluateBatch(inputs: EvaluationInput[]) {
  if (!Array.isArray(inputs) || inputs.length === 0) {
    return { batchIdentifier: '', results: [] as ActionResult[] }
  }
  if (inputs.length > 100) {
    return {
      batchIdentifier: '',
      results: [{ ok: false, error: 'A batch may contain at most 100 records.' } as ActionResult],
    }
  }

  const batchIdentifier = `BATCH-${Date.now().toString(36).toUpperCase()}`
  const results: ActionResult[] = []
  for (const input of inputs) {
    results.push(await persistEvaluation(input, 'batch', batchIdentifier))
  }
  return { batchIdentifier, results }
}
