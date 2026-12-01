import { useState } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import type { Step, LogEntry } from '../types'
import { cn } from '../lib/ui'
import { Card, CardHeader, RunStatus } from './ui'

interface Props {
  steps: Step[]
}

function getArtifactContent(step: Step): string {
  return (step.logs as LogEntry[])
    .filter((l) => !l.message.startsWith('['))
    .map((l) => l.message)
    .join('\n')
    .trim()
}

/** O que cada etapa produziu, aberto sob demanda. */
export function ArtifactPanel({ steps }: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const relevant = steps.filter((s) => s.status === 'success' || s.status === 'failed')
  if (relevant.length === 0) return null

  return (
    <Card>
      <CardHeader title="Artefatos das etapas" description="Saída registrada por agente, na ordem da execução" />
      <ul className="mt-3 border-t border-border-subtle">
        {relevant.map((step) => {
          const isOpen = !!expanded[step.id]
          const content = getArtifactContent(step)
          return (
            <li key={step.id} className="border-b border-border-subtle last:border-b-0">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setExpanded((prev) => ({ ...prev, [step.id]: !prev[step.id] }))}
                className="flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left hover:bg-surface-subtle"
              >
                <ChevronDownIcon className={cn('size-4 shrink-0 text-text-muted transition-transform', isOpen ? 'rotate-0' : '-rotate-90')} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-text-strong">{step.name}</span>
                <span className="hidden truncate font-mono text-xs text-text-muted sm:inline">{step.agent}</span>
                <RunStatus status={step.status} size="sm" />
              </button>
              {isOpen && (
                <div className="px-5 pb-4">
                  {content ? (
                    <pre className="max-h-80 overflow-y-auto rounded-md bg-surface-subtle px-4 py-3 font-mono text-xs leading-5 break-words whitespace-pre-wrap text-text-default">{content}</pre>
                  ) : (
                    <p className="text-[13px] text-text-muted">Sem conteúdo registrado para esta etapa.</p>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
