import { LockIcon, TriangleAlertIcon } from 'lucide-react'
import type { Step, LogEntry } from '../types'
import { Card, CardHeader } from './ui'

interface Props {
  steps: Step[]
}

type DecisionEntry = {
  stepName: string
  type: 'gate' | 'validator'
  message: string
}

function extractDecisions(steps: Step[]): DecisionEntry[] {
  const decisions: DecisionEntry[] = []
  for (const step of steps) {
    for (const log of step.logs as LogEntry[]) {
      if (log.message.startsWith('[gate]')) {
        decisions.push({ stepName: step.name, type: 'gate', message: log.message })
      } else if (log.message.startsWith('[validator]')) {
        decisions.push({ stepName: step.name, type: 'validator', message: log.message })
      }
    }
  }
  return decisions
}

/** Decisões de gate e validador, como ícone de traço + texto. */
export function GateDecisionPanel({ steps }: Props) {
  const decisions = extractDecisions(steps)
  if (decisions.length === 0) return null

  return (
    <Card>
      <CardHeader title="Decisões do gate" />
      <ul className="flex flex-col gap-2 px-5 pt-3 pb-5">
        {decisions.map((d, i) => (
          <li key={i} className="flex items-start gap-2.5">
            {d.type === 'gate'
              ? <LockIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-label="Gate" />
              : <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-label="Validador" />}
            <p className="min-w-0 font-mono text-xs leading-5 break-words text-text-default">
              <span className="text-text-muted">{d.stepName}: </span>{d.message}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  )
}
