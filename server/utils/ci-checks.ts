/**
 * Run the workflow_templates repo's own CI validation scripts and parse their
 * stdout into per-template / repo-level issues for the admin UI.
 *
 * Local repo mode only. Scripts are invoked with execFile (never a shell).
 *
 * Intentionally NOT integrated:
 * - check_widget_types.py: needs a running ComfyUI /object_info baseline.
 * - check_input_assets.py: already covered by WorkflowFileManager input-file
 *   checks, and the script writes report files into the repo root.
 * - validate_manifests.py: release-version gate only.
 * - link checker / analyze_models / spellcheck / site lint: network or docs-site only.
 */

import { execFile } from 'node:child_process'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { getLocalRepoRoot, isLocalRepoMode } from '~/server/utils/local-repo'

const execFileAsync = promisify(execFile)

export type CiSeverity = 'error' | 'hint' | 'warning'

export interface CiIssue {
  template?: string
  checkId: string
  checkTitle: string
  severity: CiSeverity
  kind?: string
  message: string
}

export interface CiCheckRun {
  id: string
  title: string
  status: 'pass' | 'fail' | 'warn' | 'skipped' | 'error'
  exitCode: number | null
  durationMs: number
  summary: string
  issues: CiIssue[]
}

export interface CiTemplateBucket {
  errors: CiIssue[]
  hints: CiIssue[]
}

export interface CiChecksResult {
  available: boolean
  reason?: string
  python?: string
  checkedAt: number
  checks: CiCheckRun[]
  templates: Record<string, CiTemplateBucket>
  errorCount: number
  hintCount: number
  errorTemplates: number
  hintTemplates: number
}

interface CheckSpec {
  id: string
  title: string
  script: string
  args: string[]
  parser: 'validate-templates' | 'per-template' | 'repo-level'
}

const CHECKS: CheckSpec[] = [
  {
    id: 'validate-templates',
    title: 'Templates',
    script: 'scripts/validate/validate_templates.py',
    args: [],
    parser: 'validate-templates'
  },
  {
    id: 'validate-template-notes',
    title: 'Notes',
    script: 'scripts/validate/validate_template_notes.py',
    args: [],
    parser: 'per-template'
  },
  {
    id: 'validate-subgraph-labels',
    title: 'Subgraph labels',
    script: 'scripts/validate/validate_subgraph_labels.py',
    args: [],
    parser: 'per-template'
  },
  {
    id: 'sync-is-app',
    title: 'isApp sync',
    script: 'scripts/sync/sync_is_app.py',
    args: ['--templates-dir', './templates', '--check'],
    parser: 'repo-level'
  },
  {
    id: 'sync-bundles',
    title: 'Bundles',
    script: 'scripts/sync/sync_bundles.py',
    args: ['--check-only'],
    parser: 'repo-level'
  },
  {
    id: 'validate-blueprints',
    title: 'Blueprints',
    script: 'scripts/validate/validate_blueprints.py',
    args: [],
    parser: 'repo-level'
  }
]

const CACHE_TTL_MS = 60_000
const CHECK_TIMEOUT_MS = 60_000
const PYTHON_PROBE_TIMEOUT_MS = 8_000
const MIN_PYTHON: [number, number] = [3, 10]

const INDEX_JSON_RE = /^index(?:[._-][\w.-]+)?\.json$/i

let cache: { result: CiChecksResult; expiresAt: number } | null = null
let inFlight: Promise<CiChecksResult> | null = null
let pythonCache: { repoRoot: string; python: string | null; reason?: string } | null = null

export function unavailableCiChecks(reason: string): CiChecksResult {
  return {
    available: false,
    reason,
    checkedAt: Date.now(),
    checks: [],
    templates: {},
    errorCount: 0,
    hintCount: 0,
    errorTemplates: 0,
    hintTemplates: 0
  }
}

function stripAnsi(text: string): string {
  return text.replace(/\u001b\[[0-9;]*m/g, '')
}

function combinedOutput(stdout: string, stderr: string): string {
  return [stdout, stderr].filter(Boolean).join('\n')
}

/** templates/foo.json or foo.json → foo. Index files return undefined (repo-level). */
export function templateKeyFromFilename(filename: string): string | undefined {
  const base = filename.replace(/^templates\//, '').trim()
  if (!base.toLowerCase().endsWith('.json')) return undefined
  if (INDEX_JSON_RE.test(base) || base.toLowerCase() === 'index.json') return undefined
  return base.slice(0, -'.json'.length)
}

function templateFromThumbnailFilename(filename: string): string | undefined {
  const base = filename.replace(/^templates\//, '').trim()
  const match = base.match(/^(.+)-\d+\.[A-Za-z0-9]+$/)
  if (!match) return undefined
  const name = match[1]
  if (!name || INDEX_JSON_RE.test(`${name}.json`) || name.toLowerCase().startsWith('index')) {
    return undefined
  }
  return name
}

/**
 * Map a validate_templates.py error/warning line to a template name when the
 * line clearly names one. Index files and unmatched lines stay repo-level.
 */
export function extractTemplateNameFromMessage(message: string): string | undefined {
  const text = message.trim()
  if (!text) return undefined

  const templatesPath = text.match(/(?:^|[\s:])templates\/([^\s:]+\.json)\b/)
  if (templatesPath) {
    const key = templateKeyFromFilename(templatesPath[1])
    if (key) return key
  }

  const patterns: Array<RegExp> = [
    /Referenced workflow file not found:\s+(?:templates\/)?([^\s]+\.json)/i,
    /Workflow file not referenced in index\.json:\s+(?:templates\/)?([^\s]+\.json)/i,
    /Missing required thumbnail:\s+(?:templates\/)?(\S+)/i,
    /Referenced thumbnail file not found:\s+(?:templates\/)?(\S+)/i,
    /Media file not referenced in index\.json:\s+(?:templates\/)?(\S+)/i,
    /Duplicate template name '([^']+)'/,
    /Template '([^']+)' references unknown logo provider/,
    /Error reading ([^\s:]+\.json):/i,
    /FAIL:\s+([^\s:]+\.json)\b/,
    /ERROR:\s+([^\s:]+\.json)\b/,
    /template in index\.json is missing:\s+(\S+)/i,
    /template is not in index\.json:\s+(\S+)/i
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (!match) continue
    const raw = match[1]
    if (raw.toLowerCase().endsWith('.json')) {
      const key = templateKeyFromFilename(raw)
      if (key) return key
      continue
    }
    const fromThumb = templateFromThumbnailFilename(raw)
    if (fromThumb) return fromThumb
    // Locale parity lines end with a bare template name (no file extension).
    if (!raw.includes('.') && !raw.toLowerCase().startsWith('index')) {
      return raw
    }
  }

  const jsonPrefix = text.match(/^([A-Za-z0-9][A-Za-z0-9._-]*)\.json\b/)
  if (jsonPrefix) {
    return templateKeyFromFilename(`${jsonPrefix[1]}.json`)
  }

  return undefined
}

function isContinuationLine(message: string): boolean {
  const trimmed = message.trim()
  return trimmed.startsWith('→') || trimmed.startsWith('- ') || trimmed.startsWith('at path:')
}

function lastSummaryLine(output: string): string {
  const lines = stripAnsi(output)
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .filter(line => !line.startsWith('::'))
  return lines[lines.length - 1] || ''
}

export function parseValidateTemplatesOutput(
  stdout: string,
  checkId = 'validate-templates',
  checkTitle = 'Templates'
): CiIssue[] {
  const issues: CiIssue[] = []
  const lines = stripAnsi(stdout).split(/\r?\n/)
  let section: 'none' | 'warnings' | 'errors' = 'none'
  let lastTemplate: string | undefined

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '')
    if (line.startsWith('::')) continue

    if (/^Warnings:\s*$/.test(line.trim())) {
      section = 'warnings'
      continue
    }
    if (/Validation failed with \d+ error/.test(line)) {
      section = 'errors'
      continue
    }
    if (/^={5,}$/.test(line.trim())) {
      continue
    }
    if (section === 'errors' && /^✅/.test(line.trim())) {
      section = 'none'
      continue
    }

    if (section === 'warnings') {
      const warning = line.match(/^\s*⚠️\s+(.*)$/)
      if (!warning) {
        if (line.trim() === '') continue
        if (/^={5,}$/.test(line.trim()) || /Validation failed/.test(line) || /^✅/.test(line.trim())) {
          section = 'none'
        }
        continue
      }
      const message = warning[1].trim()
      const template = extractTemplateNameFromMessage(message)
      issues.push({
        template,
        checkId,
        checkTitle,
        severity: 'warning',
        message
      })
      continue
    }

    if (section === 'errors') {
      const error = line.match(/^\s*•\s+(.*)$/)
      if (!error) continue
      const message = error[1].trim()
      let template = extractTemplateNameFromMessage(message)
      if (!template && lastTemplate && isContinuationLine(message)) {
        template = lastTemplate
      }
      if (template) lastTemplate = template
      issues.push({
        template,
        checkId,
        checkTitle,
        severity: 'error',
        message
      })
    }
  }

  return issues
}

const PER_TEMPLATE_LINE_RE =
  /^\s+(ERROR|PRE-EXISTING ERROR|HINT)\s+\[([^\]]+)\]\s+(.*)$/

export function parsePerTemplateCheckOutput(
  stdout: string,
  checkId: string,
  checkTitle: string
): CiIssue[] {
  const issues: CiIssue[] = []
  let currentTemplate: string | undefined

  for (const raw of stripAnsi(stdout).split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '')
    if (!line || line.startsWith('::')) continue
    if (/^={5,}$/.test(line.trim())) {
      currentTemplate = undefined
      continue
    }

    const fileHeader = line.match(/^templates\/([^\s]+\.json)\s*$/)
    if (fileHeader) {
      currentTemplate = templateKeyFromFilename(fileHeader[1])
      continue
    }

    const finding = line.match(PER_TEMPLATE_LINE_RE)
    if (!finding || !currentTemplate) continue

    const label = finding[1]
    const kind = finding[2]
    const message = finding[3].trim()
    // PRE-EXISTING ERROR is non-blocking: treat as a hint.
    const severity: CiSeverity = label === 'ERROR' ? 'error' : 'hint'
    issues.push({
      template: currentTemplate,
      checkId,
      checkTitle,
      severity,
      kind,
      message: label === 'PRE-EXISTING ERROR' ? `PRE-EXISTING ERROR [${kind}] ${message}` : message
    })
  }

  return issues
}

export function parseRepoLevelCheckOutput(
  stdout: string,
  stderr: string,
  exitCode: number | null,
  checkId: string,
  checkTitle: string
): CiIssue[] {
  if (exitCode === 0) return []
  const output = combinedOutput(stdout, stderr).trim()
  const message = output || `${checkTitle} failed with exit code ${exitCode ?? 'unknown'}`
  return [{
    checkId,
    checkTitle,
    severity: 'error',
    message: message.length > 2000 ? `${message.slice(0, 2000)}…` : message
  }]
}

export function aggregateCiIssues(checks: CiCheckRun[]): Pick<
  CiChecksResult,
  'templates' | 'errorCount' | 'hintCount' | 'errorTemplates' | 'hintTemplates'
> {
  const templates: Record<string, CiTemplateBucket> = {}
  let errorCount = 0
  let hintCount = 0

  for (const check of checks) {
    for (const issue of check.issues) {
      const blocking = issue.severity === 'error'
      if (blocking) errorCount += 1
      else hintCount += 1
      if (!issue.template) continue
      if (!templates[issue.template]) {
        templates[issue.template] = { errors: [], hints: [] }
      }
      if (blocking) templates[issue.template].errors.push(issue)
      else templates[issue.template].hints.push(issue)
    }
  }

  const buckets = Object.values(templates)
  return {
    templates,
    errorCount,
    hintCount,
    errorTemplates: buckets.filter(bucket => bucket.errors.length > 0).length,
    hintTemplates: buckets.filter(bucket => bucket.errors.length === 0 && bucket.hints.length > 0).length
  }
}

function childEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  delete env.PYTHONPATH
  return env
}

async function probePython(candidate: string, requireJsonschema: boolean): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync(
      candidate,
      ['-c', 'import sys; print(sys.version_info[0], sys.version_info[1])'],
      { timeout: PYTHON_PROBE_TIMEOUT_MS, env: childEnv() }
    )
    const parts = stdout.trim().split(/\s+/).map(Number)
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return false
    if (parts[0] < MIN_PYTHON[0] || (parts[0] === MIN_PYTHON[0] && parts[1] < MIN_PYTHON[1])) {
      return false
    }
    if (requireJsonschema) {
      await execFileAsync(candidate, ['-c', 'import jsonschema'], {
        timeout: PYTHON_PROBE_TIMEOUT_MS,
        env: childEnv()
      })
    }
    return true
  } catch {
    return false
  }
}

export async function resolveCiPython(repoRoot: string): Promise<{ python: string | null; reason?: string }> {
  if (pythonCache && pythonCache.repoRoot === repoRoot) {
    return { python: pythonCache.python, reason: pythonCache.reason }
  }

  const candidates: string[] = []
  const override = process.env.TEMPLATE_MANAGER_PYTHON?.trim()
  if (override) candidates.push(override)
  candidates.push(
    join(repoRoot, '.venv/bin/python'),
    '/opt/homebrew/bin/python3',
    '/opt/homebrew/bin/python3.13',
    'python3.13',
    'python3.11',
    'python3'
  )

  const seen = new Set<string>()
  for (const candidate of candidates) {
    if (!candidate || seen.has(candidate)) continue
    seen.add(candidate)
    if (await probePython(candidate, true)) {
      pythonCache = { repoRoot, python: candidate }
      return { python: candidate }
    }
  }

  const reason = 'No usable Python 3.10+ interpreter with jsonschema was found for repo CI checks.'
  pythonCache = { repoRoot, python: null, reason }
  return { python: null, reason }
}

interface ScriptResult {
  exitCode: number | null
  stdout: string
  stderr: string
  timedOut: boolean
  spawnError?: string
}

async function runPythonScript(
  python: string,
  repoRoot: string,
  script: string,
  args: string[]
): Promise<ScriptResult> {
  try {
    const { stdout, stderr } = await execFileAsync(python, [script, ...args], {
      cwd: repoRoot,
      env: childEnv(),
      timeout: CHECK_TIMEOUT_MS,
      maxBuffer: 32 * 1024 * 1024
    })
    return { exitCode: 0, stdout: stdout || '', stderr: stderr || '', timedOut: false }
  } catch (error: any) {
    const timedOut = Boolean(error?.killed) || error?.code === 'ETIMEDOUT' || error?.signal === 'SIGTERM'
    return {
      exitCode: typeof error?.code === 'number' ? error.code : (timedOut ? null : 1),
      stdout: typeof error?.stdout === 'string' ? error.stdout : '',
      stderr: typeof error?.stderr === 'string' ? error.stderr : '',
      timedOut,
      spawnError: timedOut ? undefined : (error?.message ? String(error.message) : undefined)
    }
  }
}

function statusForCheck(exitCode: number | null, issues: CiIssue[], timedOut: boolean): CiCheckRun['status'] {
  if (timedOut) return 'error'
  if (exitCode !== 0) return 'fail'
  if (issues.some(issue => issue.severity === 'error')) return 'fail'
  if (issues.length > 0) return 'warn'
  return 'pass'
}

async function scriptExists(repoRoot: string, relativePath: string): Promise<boolean> {
  try {
    await fs.access(join(repoRoot, relativePath))
    return true
  } catch {
    return false
  }
}

async function runOneCheck(python: string, repoRoot: string, spec: CheckSpec): Promise<CiCheckRun> {
  const started = Date.now()
  if (!(await scriptExists(repoRoot, spec.script))) {
    return {
      id: spec.id,
      title: spec.title,
      status: 'skipped',
      exitCode: null,
      durationMs: Date.now() - started,
      summary: `Script not found: ${spec.script}`,
      issues: []
    }
  }

  const result = await runPythonScript(python, repoRoot, spec.script, spec.args)
  const durationMs = Date.now() - started
  const output = combinedOutput(result.stdout, result.stderr)

  if (result.timedOut) {
    return {
      id: spec.id,
      title: spec.title,
      status: 'error',
      exitCode: null,
      durationMs,
      summary: `${spec.title} timed out after ${CHECK_TIMEOUT_MS / 1000}s`,
      issues: [{
        checkId: spec.id,
        checkTitle: spec.title,
        severity: 'error',
        message: `${spec.script} timed out after ${CHECK_TIMEOUT_MS / 1000}s`
      }]
    }
  }

  let issues: CiIssue[] = []
  if (spec.parser === 'validate-templates') {
    issues = parseValidateTemplatesOutput(output, spec.id, spec.title)
    if (result.exitCode !== 0 && issues.filter(issue => issue.severity === 'error').length === 0) {
      issues.push(...parseRepoLevelCheckOutput(result.stdout, result.stderr, result.exitCode, spec.id, spec.title))
    }
  } else if (spec.parser === 'per-template') {
    issues = parsePerTemplateCheckOutput(output, spec.id, spec.title)
    if (result.exitCode !== 0 && issues.filter(issue => issue.severity === 'error').length === 0) {
      issues.push(...parseRepoLevelCheckOutput(result.stdout, result.stderr, result.exitCode, spec.id, spec.title))
    }
  } else {
    issues = parseRepoLevelCheckOutput(result.stdout, result.stderr, result.exitCode, spec.id, spec.title)
  }

  const spawnFailed = Boolean(result.spawnError && !output)
  const status = spawnFailed
    ? 'error'
    : statusForCheck(result.exitCode, issues, false)
  const summary = lastSummaryLine(output)
    || (spawnFailed ? result.spawnError : '')
    || (status === 'pass' ? `${spec.title} passed` : `${spec.title} ${status}`)

  return {
    id: spec.id,
    title: spec.title,
    status,
    exitCode: result.exitCode,
    durationMs,
    summary,
    issues: spawnFailed && issues.length === 0
      ? [{
          checkId: spec.id,
          checkTitle: spec.title,
          severity: 'error',
          message: result.spawnError || `${spec.script} failed to start`
        }]
      : issues
  }
}

async function executeCiChecks(): Promise<CiChecksResult> {
  if (!isLocalRepoMode()) {
    return unavailableCiChecks('Repo CI checks are only available in local repo mode.')
  }

  let repoRoot: string
  try {
    repoRoot = getLocalRepoRoot()
  } catch (error) {
    return unavailableCiChecks(error instanceof Error ? error.message : 'Local repo root is unavailable.')
  }

  const { python, reason } = await resolveCiPython(repoRoot)
  if (!python) {
    return unavailableCiChecks(reason || 'Python is unavailable.')
  }

  const checks = await Promise.all(CHECKS.map(spec => runOneCheck(python, repoRoot, spec)))
  const aggregated = aggregateCiIssues(checks)

  return {
    available: true,
    python,
    checkedAt: Date.now(),
    checks,
    ...aggregated
  }
}

export async function runCiChecks(options?: { refresh?: boolean }): Promise<CiChecksResult> {
  const refresh = Boolean(options?.refresh)
  const now = Date.now()

  if (!refresh && cache && cache.expiresAt > now) {
    return cache.result
  }

  if (!refresh && inFlight) {
    return inFlight
  }

  const run = executeCiChecks()
    .then((result) => {
      cache = { result, expiresAt: Date.now() + CACHE_TTL_MS }
      return result
    })
    .catch((error) => {
      const result = unavailableCiChecks(error instanceof Error ? error.message : String(error))
      cache = { result, expiresAt: Date.now() + 5_000 }
      return result
    })
    .finally(() => {
      if (inFlight === run) inFlight = null
    })

  inFlight = run
  return run
}

export function resetCiChecksCacheForTests(): void {
  cache = null
  inFlight = null
  pythonCache = null
}
