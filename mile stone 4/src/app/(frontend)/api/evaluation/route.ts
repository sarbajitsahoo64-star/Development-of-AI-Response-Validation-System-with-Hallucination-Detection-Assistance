import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { getPayload, type JsonObject } from 'payload'
import config from '@/payload.config'
import { parseCSV, processInputs, rubric, type Run } from '@/lib/evaluation'

const cookieName = 'evalsignal_workspace'
const scopeOf = (token: string) => createHash('sha256').update(token).digest('hex')
const respond = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
const serialize = (doc: { key: string; name: string; mode: string; date: string; scope?: string; results: unknown; errors: unknown }): Run => ({
  key: doc.key, name: doc.name, mode: doc.mode === 'Batch' ? 'Batch' : 'Single', date: doc.date, demo: doc.scope === 'demo',
  results: doc.results as Run['results'], errors: doc.errors as Run['errors'],
})

export async function GET() {
  try {
    const token = (await cookies()).get(cookieName)?.value
    const payload = await getPayload({ config })
    const runs: Run[] = []
    for (let page = 1; ; page++) {
      const found = await payload.find({ collection: 'evaluation-runs', overrideAccess: false, context: { evaluationScope: token ? scopeOf(token) : 'demo' }, depth: 0, limit: 50, page, sort: '-date' })
      runs.push(...found.docs.map(serialize))
      if (!found.hasNextPage) break
    }
    return respond({ runs })
  } catch {
    return respond({ error: 'Could not load saved evaluations. Try again.' }, 503)
  }
}

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site' || !request.headers.get('content-type')?.startsWith('application/json')) return respond({ error: 'Unsupported request.' }, 415)
  let body: Record<string, unknown>, outcome: ReturnType<typeof processInputs>
  try {
    if (Number(request.headers.get('content-length')) > 1_500_000) return respond({ error: 'Submission exceeds 1.5 MB.' }, 413)
    const reader = request.body?.getReader()
    if (!reader) return respond({ error: 'Missing submission.' }, 400)
    const decoder = new TextDecoder()
    let text = '', size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if ((size += value.length) > 1_500_000) { await reader.cancel(); return respond({ error: 'Submission exceeds 1.5 MB.' }, 413) }
      text += decoder.decode(value, { stream: true })
    }
    body = JSON.parse(text + decoder.decode())
    if (body?.mode !== 'Single' && body?.mode !== 'Batch') throw new Error('Select single or batch evaluation.')
    outcome = processInputs(body.mode === 'Batch' ? parseCSV(typeof body.csv === 'string' ? body.csv : '') : [{ row: 1, input: body }])
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : 'Invalid submission.' }, 400)
  }
  if (!outcome.results.length) return respond({ error: 'No responses could be evaluated.', errors: outcome.errors }, 422)
  try {
    const jar = await cookies()
    const token = jar.get(cookieName)?.value ?? randomBytes(32).toString('hex')
    const scope = scopeOf(token)
    const payload = await getPayload({ config })
    const doc = await payload.create({
      collection: 'evaluation-runs', overrideAccess: false, depth: 0, context: { evaluationScope: scope },
      data: {
        key: randomUUID(), name: (typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '') || (body.mode === 'Batch' ? 'CSV evaluation' : 'Single evaluation'),
        mode: body.mode === 'Batch' ? 'Batch' : 'Single', date: new Date().toISOString(), scope, rubric,
        results: outcome.results as unknown as JsonObject[], errors: outcome.errors as unknown as JsonObject[],
      },
    })
    jar.set(cookieName, token, { httpOnly: true, sameSite: 'strict', secure: request.headers.get('x-forwarded-proto') === 'https' || new URL(request.url).protocol === 'https:', path: '/', maxAge: 60 * 60 * 24 * 365 })
    return respond({ run: serialize(doc) }, 201)
  } catch {
    return respond({ error: 'Results could not be saved. Please try again.' }, 503)
  }
}
