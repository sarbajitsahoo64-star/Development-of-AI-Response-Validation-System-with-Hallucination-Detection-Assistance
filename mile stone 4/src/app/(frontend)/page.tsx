import type { Metadata } from 'next'
import Dashboard from './dashboard'

export const metadata: Metadata = {
  title: 'Evalsignal — Evaluation Workspace',
  description: 'Inspect AI response quality, compare evaluation runs, and export evidence-backed reports.',
}

export default function HomePage() {
  return <Dashboard />
}
