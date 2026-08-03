import { useEffect, useState } from 'react'
import type { Task, Step, LogEntry, AppliedFile } from '../types'
import { api } from '../services/api'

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

const TYPE_STYLE: Record<string, React.CSSProperties> = {
  py:   { color: 'hsl(199 89% 58%)', background: 'hsl(199 89% 48% / 0.1)', border: '1px solid hsl(199 89% 48% / 0.3)' },
  tsx:  { color: 'hsl(262 83% 70%)', background: 'hsl(262 83% 53% / 0.1)', border: '1px solid hsl(262 83% 53% / 0.3)' },
  ts:   { color: 'hsl(221 83% 65%)', background: 'hsl(221 83% 53% / 0.1)', border: '1px solid hsl(221 83% 53% / 0.3)' },
  js:   { color: 'hsl(50 95% 55%)',  background: 'hsl(50 95% 50% / 0.1)',  border: '1px solid hsl(50 95% 50% / 0.3)'  },
  jsx:  { color: 'hsl(50 95% 55%)',  background: 'hsl(50 95% 50% / 0.1)',  border: '1px solid hsl(50 95% 50% / 0.3)'  },
  md:   { color: 'hsl(38 92% 55%)',  background: 'hsl(38 92% 50% / 0.1)',  border: '1px solid hsl(38 92% 50% / 0.3)'  },
  sql:  { color: 'hsl(142 71% 52%)', background: 'hsl(142 71% 45% / 0.1)', border: '1px solid hsl(142 71% 45% / 0.3)' },
  json: { color: 'hsl(215 20% 60%)', background: 'hsl(215 20% 14% / 0.5)', border: '1px solid hsl(215 20% 25%)'        },
  yaml: { color: 'hsl(215 20% 60%)', background: 'hsl(215 20% 14% / 0.5)', border: '1px solid hsl(215 20% 25%)'        },
  yml:  { color: 'hsl(215 20% 60%)', background: 'hsl(215 20% 14% / 0.5)', border: '1px solid hsl(215 20% 25%)'        },
}

const ACTION_STYLE: Record<string, React.CSSProperties> = {
  created: { color: 'hsl(142 71% 52%)', background: 'hsl(142 71% 45% / 0.1)', border: '1px solid hsl(142 71% 45% / 0.3)' },
  updated: { color: 'hsl(38 92% 55%)',  background: 'hsl(38 92% 50% / 0.1)',  border: '1px solid hsl(38 92% 50% / 0.3)'  },
  error:   { color: 'hsl(0 72% 58%)',   background: 'hsl(0 72% 50% / 0.08)',  border: '1px solid hsl(0 72% 50% / 0.25)'  },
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
  if (bytes < 1024) return `${bytes}b`
  return `${(bytes / 1024).toFixed(1)}kb`
}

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

  return (
    <div className="panel animate-fade-in" style={{ animationDelay: '300ms' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <p className="panel-title" style={{ textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>
            Arquivos alterados
          </p>
          {hasReal && (
            <span style={{
              fontSize: '0.6875rem', fontWeight: 600, padding: '2px 8px', borderRadius: '100px',
              background: 'hsl(142 71% 45% / 0.1)', color: 'hsl(142 71% 55%)', border: '1px solid hsl(142 71% 45% / 0.25)',
            }}>
              escritos no disco
            </span>
          )}
        </div>
        {files.length > 0 && (
          <span style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(var(--muted-foreground))' }}>
            {files.length} {files.length === 1 ? 'arquivo' : 'arquivos'}
            {errorCount > 0 && (
              <span style={{ color: 'hsl(0 72% 58%)', marginLeft: '6px' }}>• {errorCount} erro{errorCount > 1 ? 's' : ''}</span>
            )}
          </span>
        )}
      </div>

      {files.length === 0 ? (
        <p style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(var(--muted-foreground))' }}>
          {task.status === 'running'
            ? 'Aguardando implementação…'
            : implDone && !task.workspace_path
              ? 'Workspace não configurado — arquivos não foram escritos no disco.'
              : 'Nenhum arquivo detectado.'}
        </p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
          {files.map((file) => (
            <div
              key={file.path}
              title={file.action === 'error' ? (file.error_message ?? '') : file.path}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.625rem',
                background: 'hsl(var(--background))',
                border: file.action === 'error'
                  ? '1px solid hsl(0 72% 50% / 0.3)'
                  : '1px solid hsl(var(--border) / 0.6)',
                borderRadius: 'calc(var(--radius) - 2px)',
                padding: '0.5rem 0.75rem',
                minWidth: 0,
              }}
            >
              <span style={{
                flexShrink: 0, fontSize: '0.6875rem', fontFamily: 'JetBrains Mono, monospace',
                padding: '0.125rem 0.375rem', borderRadius: '4px',
                ...(TYPE_STYLE[file.ext] ?? {
                  color: 'hsl(var(--muted-foreground))',
                  background: 'hsl(var(--muted))',
                  border: '1px solid hsl(var(--border))',
                }),
              }}>
                .{file.ext || '?'}
              </span>

              <span style={{
                fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace',
                color: file.action === 'error' ? 'hsl(0 72% 58%)' : 'hsl(var(--muted-foreground))',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                minWidth: 0, flex: 1,
              }}>
                {file.path}
              </span>

              {file.real && file.action && (
                <span style={{
                  flexShrink: 0, fontSize: '0.6rem', fontWeight: 600, padding: '1px 6px',
                  borderRadius: '4px', textTransform: 'uppercase', letterSpacing: '0.05em',
                  ...(ACTION_STYLE[file.action] ?? {}),
                }}>
                  {file.action === 'created' ? '+' : file.action === 'updated' ? '~' : '✗'}
                </span>
              )}

              {file.real && file.size_bytes != null && file.action !== 'error' && (
                <span style={{
                  flexShrink: 0, fontSize: '0.6875rem', fontFamily: 'JetBrains Mono, monospace',
                  color: 'hsl(215 20% 38%)',
                }}>
                  {fmtSize(file.size_bytes)}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
