import { useEffect, useState } from 'react'
import type { Task, Step, LogEntry, AppliedFile } from '../types'
import { api } from '../services/api'
import { FileCodeIcon } from 'lucide-react'
import { Card, CardHeader, StatusIndicator } from './ui'

interface Props {
  task: Task
}

interface ParsedFile {
  path: string
  ext: string
  action?: 'created' | 'updated' | 'error'
  size_bytes?: number
  error_message?: string | null
  real: boolean
}

const KNOWN_EXTS = new Set([
  'py', 'ts', 'tsx', 'js', 'jsx', 'md', 'json', 'yaml', 'yml',
  'sql', 'sh', 'css', 'html', 'txt', 'toml', 'env', 'go', 'rs',
])

function extractFilesFromLogs(logs: LogEntry[]): ParsedFile[] {
  const found = new Map<string, string>()
  const pathRe = /(?:^|[\s`|*>\-–:,])(([\w.\-]+\/)*[\w.\-]+\.(\w{1,6}))/g

  for (const log of logs) {
    if (log.message.startsWith('[')) continue
    let match: RegExpExecArray | null
    pathRe.lastIndex = 0
    while ((match = pathRe.exec(log.message)) !== null) {
      const fullPath = match[1]
      const ext = match[3].toLowerCase()
      if (!KNOWN_EXTS.has(ext)) continue
      if (fullPath.startsWith('http')) continue
      if (fullPath.length < 5) continue
      found.set(fullPath, ext)
    }
  }

  return Array.from(found.entries())
    .map(([path, ext]) => ({ path, ext, real: false }))
    .slice(0, 20)
}

function getFilesFromTask(task: Task): ParsedFile[] {
  const stepsToCheck = ['Implementation', 'Architecture', 'Planning']
  for (const stepName of stepsToCheck) {
    const step: Step | undefined = task.steps.find((s) => s.name === stepName && s.status === 'success')
    if (!step || step.logs.length === 0) continue
    const files = extractFilesFromLogs(step.logs as LogEntry[])
    if (files.length > 0) return files
  }
  return []
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`
}

const ACTION = {
  created: { tone: 'success', label: 'Criado' },
  updated: { tone: 'info', label: 'Alterado' },
  error: { tone: 'danger', label: 'Erro' },
} as const

export function ChangedFiles({ task }: Props) {
  const [appliedFiles, setAppliedFiles] = useState<AppliedFile[] | null>(null)

  const implStep = task.steps.find((s) => s.name === 'Implementation')
  const implDone = implStep?.status === 'success'

  useEffect(() => {
    if (!implDone) { setAppliedFiles(null); return }
    api.listAppliedFiles(task.id)
      .then(setAppliedFiles)
      .catch(() => setAppliedFiles([]))
  }, [task.id, implDone])

  const isRelevant = task.status === 'running' || task.status === 'success' || task.status === 'failed'
  if (!isRelevant) return null

  // Usa arquivos reais se disponíveis, fallback para parser de logs
  const hasReal = appliedFiles !== null && appliedFiles.length > 0
  const files: ParsedFile[] = hasReal
    ? appliedFiles!.map((f) => ({
        path: f.rel_path,
        ext: f.rel_path.split('.').pop()?.toLowerCase() ?? '',
        action: f.action,
        size_bytes: f.size_bytes,
        error_message: f.error_message,
        real: true,
      }))
    : getFilesFromTask(task)

  const errorCount = files.filter((f) => f.action === 'error').length

  const description = hasReal
    ? 'Escritos no disco do workspace'
    : files.length > 0 ? 'Citados nos logs das etapas' : undefined

  return (
    <Card>
      <CardHeader
        title="Arquivos alterados"
        description={description}
        actions={files.length > 0 && (
          <span className="text-[13px] text-text-muted tabular-nums">
            {files.length} {files.length === 1 ? 'arquivo' : 'arquivos'}
            {errorCount > 0 && <span className="ml-2 font-medium text-danger">{errorCount} {errorCount > 1 ? 'erros' : 'erro'}</span>}
          </span>
        )}
      />

      {files.length === 0 ? (
        <p className="px-5 pt-3 pb-5 text-[13px] text-text-muted">
          {task.status === 'running'
            ? 'Aguardando a implementação…'
            : implDone && !task.workspace_path
              ? 'Workspace não configurado: os arquivos não foram escritos no disco.'
              : 'Nenhum arquivo detectado.'}
        </p>
      ) : (
        <ul className="grid gap-x-4 px-3 pt-2 pb-3 md:grid-cols-2">
          {files.map((file) => (
            <li key={file.path} title={file.action === 'error' ? (file.error_message ?? '') : file.path} className="flex min-w-0 items-center gap-3 rounded-md px-2 py-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-text-muted shadow-[inset_0_0_0_1px_var(--border-subtle)]">
                <FileCodeIcon className="size-4 stroke-[1.8]" aria-hidden />
              </span>
              <span className={`min-w-0 flex-1 truncate font-mono text-[12.5px] ${file.action === 'error' ? 'text-danger' : 'text-text-default'}`}>{file.path}</span>
              {file.real && file.size_bytes != null && file.action !== 'error' && (
                <span className="shrink-0 font-mono text-xs text-text-muted tabular-nums">{fmtSize(file.size_bytes)}</span>
              )}
              {file.real && file.action && <StatusIndicator tone={ACTION[file.action].tone} label={ACTION[file.action].label} size="sm" />}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
