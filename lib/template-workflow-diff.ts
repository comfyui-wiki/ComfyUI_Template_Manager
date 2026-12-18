/**
 * Structured human-readable diff of ComfyUI template workflow JSON
 * (templates/<name>.json) against a compare baseline.
 *
 * Pure library: no Vue/Nuxt imports.
 */

const NOTE_NODE_TYPES = new Set(['Note', 'MarkdownNote', 'StickyNote', 'NoteNode', 'TextNode'])

const TOP_LEVEL_NOISE = new Set([
  'id',
  'last_node_id',
  'last_link_id',
  'revision',
  'extra',
  'version',
  'config',
  'groups',
  'links'
])

const NODE_NOISE_FIELDS = new Set([
  'order',
  'pos',
  'size',
  'flags',
  'color',
  'bgcolor',
  'properties',
  'widgets_values',
  'widgets_values_named',
  'inputs',
  'outputs',
  'widgets'
])

export type DiffStatus = 'modified' | 'new' | 'deleted' | 'unchanged'

export type ChangeKind =
  | 'note'
  | 'widget'
  | 'models'
  | 'node_added'
  | 'node_removed'
  | 'other'

export type LineDiffType = 'context' | 'added' | 'removed' | 'collapse'

export interface LineDiffLine {
  type: LineDiffType
  text: string
  /** Present when type === 'collapse' */
  count?: number
}

export interface GraphScope {
  kind: 'main' | 'subgraph'
  label: string
  subgraphId?: string | number | null
  subgraphName?: string | null
  key: string
}

export interface ModelEntryInfo {
  name: string
  url: string
  directory?: string
}

export interface NoteChange {
  kind: 'note'
  action: 'modified' | 'added' | 'deleted'
  scope: GraphScope
  nodeId: string | number
  nodeType: string
  oldTitle?: string | null
  newTitle?: string | null
  oldText?: string
  newText?: string
  lines: LineDiffLine[]
  addedLines: number
  removedLines: number
}

export interface WidgetChange {
  kind: 'widget'
  scope: GraphScope
  nodeId: string | number
  nodeType: string
  title?: string | null
  labels: string[]
  oldValue: unknown
  newValue: unknown
  oldDisplay: string
  newDisplay: string
}

export interface ModelsChange {
  kind: 'models'
  scope: GraphScope
  nodeId: string | number
  nodeType: string
  title?: string | null
  added: ModelEntryInfo[]
  removed: ModelEntryInfo[]
  renamed: Array<{ old: ModelEntryInfo; new: ModelEntryInfo }>
  urlChanged: Array<{ old: ModelEntryInfo; new: ModelEntryInfo }>
}

export interface NodePresenceChange {
  kind: 'node_added' | 'node_removed'
  scope: GraphScope
  nodeId: string | number
  nodeType: string
  title?: string | null
}

export interface OtherChange {
  kind: 'other'
  summary: string
  scope?: GraphScope
  nodeId?: string | number
  nodeType?: string
  title?: string | null
}

export type TemplateChange =
  | NoteChange
  | WidgetChange
  | ModelsChange
  | NodePresenceChange
  | OtherChange

export interface DiffSummary {
  noteChanges: number
  widgetChanges: number
  modelChanges: number
  nodeAdded: number
  nodeRemoved: number
  otherChanges: number
}

export interface TemplateWorkflowDiffResult {
  status: DiffStatus
  summary: DiffSummary
  changes: TemplateChange[]
  /** Present for new/deleted files */
  overview?: {
    nodeCount: number
    noteTitles: string[]
  }
}

interface ScopedNode {
  scope: GraphScope
  node: Record<string, unknown>
  id: string | number
}

function emptySummary(): DiffSummary {
  return {
    noteChanges: 0,
    widgetChanges: 0,
    modelChanges: 0,
    nodeAdded: 0,
    nodeRemoved: 0,
    otherChanges: 0
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function nodeIdOf(node: Record<string, unknown>): string | number {
  const id = node.id
  if (typeof id === 'number' || typeof id === 'string') return id
  return String(id ?? '')
}

function nodeTypeOf(node: Record<string, unknown>): string {
  return String(node.type ?? '')
}

function nodeTitleOf(node: Record<string, unknown>): string | null {
  const title = node.title
  return typeof title === 'string' && title.trim() ? title : null
}

function isNoteNode(type: string): boolean {
  return NOTE_NODE_TYPES.has(type)
}

function mainScope(): GraphScope {
  return { kind: 'main', label: 'Main graph', key: 'main' }
}

function subgraphScope(sg: Record<string, unknown>): GraphScope {
  const id = (sg.id as string | number | undefined) ?? null
  const name = typeof sg.name === 'string' && sg.name.trim() ? sg.name : null
  const label = name ? `Subgraph: ${name}` : id != null ? `Subgraph: ${id}` : 'Subgraph'
  return {
    kind: 'subgraph',
    label,
    subgraphId: id,
    subgraphName: name,
    key: `subgraph:${id ?? name ?? 'unknown'}`
  }
}

function collectScopedNodes(doc: unknown): ScopedNode[] {
  const root = asRecord(doc)
  if (!root) return []

  const out: ScopedNode[] = []

  const pushNodes = (nodes: unknown, scope: GraphScope) => {
    if (!Array.isArray(nodes)) return
    for (const raw of nodes) {
      const node = asRecord(raw)
      if (!node) continue
      out.push({ scope, node, id: nodeIdOf(node) })
    }
  }

  pushNodes(root.nodes, mainScope())

  const definitions = asRecord(root.definitions)
  const subgraphs = definitions?.subgraphs
  if (Array.isArray(subgraphs)) {
    for (const raw of subgraphs) {
      const sg = asRecord(raw)
      if (!sg) continue
      pushNodes(sg.nodes, subgraphScope(sg))
    }
  }

  return out
}

function countNodes(doc: unknown): number {
  return collectScopedNodes(doc).length
}

function collectNoteTitles(doc: unknown): string[] {
  const titles: string[] = []
  for (const { node } of collectScopedNodes(doc)) {
    if (!isNoteNode(nodeTypeOf(node))) continue
    const title = nodeTitleOf(node) || 'Note'
    if (!titles.includes(title)) titles.push(title)
  }
  return titles
}

/** Prefer widgets_values_named.text, else widgets_values[0]. */
export function extractNoteText(node: Record<string, unknown>): string {
  const named = asRecord(node.widgets_values_named)
  if (named && typeof named.text === 'string') return named.text

  const wv = node.widgets_values
  if (Array.isArray(wv) && typeof wv[0] === 'string') return wv[0]
  if (typeof wv === 'string') return wv
  return ''
}

function splitLines(text: string): string[] {
  if (!text) return []
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
}

/**
 * Simple LCS-based line diff. Returns aligned pairs then collapsed for display.
 */
export function computeLineDiff(oldText: string, newText: string): {
  lines: LineDiffLine[]
  addedLines: number
  removedLines: number
} {
  const a = splitLines(oldText)
  const b = splitLines(newText)
  const n = a.length
  const m = b.length

  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }

  const raw: LineDiffLine[] = []
  let i = 0
  let j = 0
  let addedLines = 0
  let removedLines = 0

  while (i < n && j < m) {
    if (a[i] === b[j]) {
      raw.push({ type: 'context', text: a[i] })
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'removed', text: a[i] })
      removedLines++
      i++
    } else {
      raw.push({ type: 'added', text: b[j] })
      addedLines++
      j++
    }
  }
  while (i < n) {
    raw.push({ type: 'removed', text: a[i++] })
    removedLines++
  }
  while (j < m) {
    raw.push({ type: 'added', text: b[j++] })
    addedLines++
  }

  return { lines: collapseContextRuns(raw, 4), addedLines, removedLines }
}

/** Collapse consecutive context lines longer than `maxKeep` into a collapse marker. */
export function collapseContextRuns(lines: LineDiffLine[], maxKeep = 4): LineDiffLine[] {
  const out: LineDiffLine[] = []
  let i = 0
  while (i < lines.length) {
    if (lines[i].type !== 'context') {
      out.push(lines[i])
      i++
      continue
    }
    let j = i
    while (j < lines.length && lines[j].type === 'context') j++
    const run = lines.slice(i, j)
    if (run.length <= maxKeep) {
      out.push(...run)
    } else {
      const keepHead = 2
      const keepTail = 2
      out.push(...run.slice(0, keepHead))
      out.push({
        type: 'collapse',
        text: `… ${run.length - keepHead - keepTail} unchanged lines`,
        count: run.length - keepHead - keepTail
      })
      out.push(...run.slice(run.length - keepTail))
    }
    i = j
  }
  return out
}

function stableStringify(value: unknown): string {
  if (value === undefined) return 'undefined'
  if (value === null) return 'null'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value, (_k, v) => {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const sorted: Record<string, unknown> = {}
        for (const key of Object.keys(v as Record<string, unknown>).sort()) {
          sorted[key] = (v as Record<string, unknown>)[key]
        }
        return sorted
      }
      return v
    }, 2)
  } catch {
    return String(value)
  }
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  return stableStringify(a) === stableStringify(b)
}

function parseModelEntry(raw: unknown): ModelEntryInfo | null {
  const rec = asRecord(raw)
  if (!rec) return null
  const name = typeof rec.name === 'string' ? rec.name : ''
  const url = typeof rec.url === 'string' ? rec.url : ''
  if (!name && !url) return null
  const directory = typeof rec.directory === 'string' ? rec.directory : undefined
  return { name, url, directory }
}

function modelKey(entry: ModelEntryInfo): string {
  if (entry.url) return `url:${entry.url}`
  return `name:${entry.name}`
}

export function diffModelLists(
  oldModels: unknown,
  newModels: unknown
): Pick<ModelsChange, 'added' | 'removed' | 'renamed' | 'urlChanged'> | null {
  const oldList = (Array.isArray(oldModels) ? oldModels : [])
    .map(parseModelEntry)
    .filter((m): m is ModelEntryInfo => Boolean(m))
  const newList = (Array.isArray(newModels) ? newModels : [])
    .map(parseModelEntry)
    .filter((m): m is ModelEntryInfo => Boolean(m))

  if (oldList.length === 0 && newList.length === 0) return null
  if (
    oldList.length === newList.length &&
    oldList.every((m, idx) =>
      m.name === newList[idx].name &&
      m.url === newList[idx].url &&
      m.directory === newList[idx].directory
    )
  ) {
    return null
  }

  const byUrlOld = new Map<string, ModelEntryInfo>()
  const byNameOld = new Map<string, ModelEntryInfo>()
  for (const m of oldList) {
    if (m.url) byUrlOld.set(m.url, m)
    if (m.name) byNameOld.set(m.name, m)
  }

  const byUrlNew = new Map<string, ModelEntryInfo>()
  const byNameNew = new Map<string, ModelEntryInfo>()
  for (const m of newList) {
    if (m.url) byUrlNew.set(m.url, m)
    if (m.name) byNameNew.set(m.name, m)
  }

  const usedOld = new Set<string>()
  const usedNew = new Set<string>()
  const renamed: Array<{ old: ModelEntryInfo; new: ModelEntryInfo }> = []
  const urlChanged: Array<{ old: ModelEntryInfo; new: ModelEntryInfo }> = []

  // Same URL, different name => renamed
  for (const [url, oldM] of byUrlOld) {
    const newM = byUrlNew.get(url)
    if (!newM) continue
    usedOld.add(modelKey(oldM))
    usedNew.add(modelKey(newM))
    if (oldM.name !== newM.name) {
      renamed.push({ old: oldM, new: newM })
    }
  }

  // Same name, different URL => url changed
  for (const [name, oldM] of byNameOld) {
    if (usedOld.has(modelKey(oldM))) continue
    const newM = byNameNew.get(name)
    if (!newM || usedNew.has(modelKey(newM))) continue
    usedOld.add(modelKey(oldM))
    usedNew.add(modelKey(newM))
    if (oldM.url !== newM.url) {
      urlChanged.push({ old: oldM, new: newM })
    }
  }

  const removed = oldList.filter(m => !usedOld.has(modelKey(m)))
  const added = newList.filter(m => !usedNew.has(modelKey(m)))

  if (added.length === 0 && removed.length === 0 && renamed.length === 0 && urlChanged.length === 0) {
    return null
  }

  return { added, removed, renamed, urlChanged }
}

interface PendingWidget {
  label: string
  oldValue: unknown
  newValue: unknown
}

function collectWidgetTransitions(
  oldNode: Record<string, unknown> | null,
  newNode: Record<string, unknown> | null
): PendingWidget[] {
  const pending: PendingWidget[] = []

  const oldWv = oldNode?.widgets_values
  const newWv = newNode?.widgets_values
  const oldArr = Array.isArray(oldWv) ? oldWv : null
  const newArr = Array.isArray(newWv) ? newWv : null

  if (oldArr || newArr) {
    const max = Math.max(oldArr?.length ?? 0, newArr?.length ?? 0)
    for (let i = 0; i < max; i++) {
      const ov = oldArr ? oldArr[i] : undefined
      const nv = newArr ? newArr[i] : undefined
      if (valuesEqual(ov, nv)) continue

      let label = `widgets_values[${i}]`
      // Prefer a named key whose value matches this old→new transition
      const namedOld = asRecord(oldNode?.widgets_values_named)
      const namedNew = asRecord(newNode?.widgets_values_named)
      if (namedOld || namedNew) {
        const keys = new Set([
          ...Object.keys(namedOld || {}),
          ...Object.keys(namedNew || {})
        ])
        for (const key of keys) {
          const no = namedOld?.[key]
          const nn = namedNew?.[key]
          if (valuesEqual(no, ov) && valuesEqual(nn, nv)) {
            label = key
            break
          }
        }
      }
      pending.push({ label, oldValue: ov, newValue: nv })
    }
  } else if (!valuesEqual(oldWv, newWv) && (oldWv !== undefined || newWv !== undefined)) {
    pending.push({
      label: 'widgets_values',
      oldValue: oldWv,
      newValue: newWv
    })
  }

  const oldNamed = asRecord(oldNode?.widgets_values_named)
  const newNamed = asRecord(newNode?.widgets_values_named)
  if (oldNamed || newNamed) {
    const keys = [...new Set([...Object.keys(oldNamed || {}), ...Object.keys(newNamed || {})])].sort()
    for (const key of keys) {
      const ov = oldNamed?.[key]
      const nv = newNamed?.[key]
      if (valuesEqual(ov, nv)) continue
      pending.push({
        label: `widgets_values_named.${key}`,
        oldValue: ov,
        newValue: nv
      })
    }
  }

  return pending
}

/**
 * Merge widget transitions that represent the same old→new value into one item
 * with multiple labels. Always keep named-only changes.
 */
export function mergeWidgetTransitions(pending: PendingWidget[]): Array<{
  labels: string[]
  oldValue: unknown
  newValue: unknown
}> {
  const merged: Array<{ labels: string[]; oldValue: unknown; newValue: unknown }> = []

  for (const item of pending) {
    const existing = merged.find(
      m => valuesEqual(m.oldValue, item.oldValue) && valuesEqual(m.newValue, item.newValue)
    )
    if (existing) {
      if (!existing.labels.includes(item.label)) existing.labels.push(item.label)
      continue
    }
    merged.push({
      labels: [item.label],
      oldValue: item.oldValue,
      newValue: item.newValue
    })
  }

  // Prefer readable label order: bare widget names, then widgets_values[i], then named.*
  for (const item of merged) {
    item.labels.sort((a, b) => {
      const score = (label: string) => {
        if (label.startsWith('widgets_values_named.')) return 2
        if (label.startsWith('widgets_values')) return 1
        return 0
      }
      const d = score(a) - score(b)
      return d !== 0 ? d : a.localeCompare(b)
    })
  }

  return merged
}

function pairNodes(
  baseNodes: ScopedNode[],
  currentNodes: ScopedNode[]
): {
  paired: Array<{ base: ScopedNode | null; current: ScopedNode | null }>
  baseOnly: ScopedNode[]
  currentOnly: ScopedNode[]
} {
  const baseByScopeId = new Map<string, ScopedNode>()
  const currentByScopeId = new Map<string, ScopedNode>()
  for (const n of baseNodes) baseByScopeId.set(`${n.scope.key}::${n.id}`, n)
  for (const n of currentNodes) currentByScopeId.set(`${n.scope.key}::${n.id}`, n)

  const paired: Array<{ base: ScopedNode | null; current: ScopedNode | null }> = []
  const usedBase = new Set<string>()
  const usedCurrent = new Set<string>()

  for (const [key, base] of baseByScopeId) {
    const current = currentByScopeId.get(key)
    if (current) {
      paired.push({ base, current })
      usedBase.add(key)
      usedCurrent.add(key)
    }
  }

  // Cross-scope match for notes/loaders by id
  const remainingBase = baseNodes.filter(n => !usedBase.has(`${n.scope.key}::${n.id}`))
  const remainingCurrent = currentNodes.filter(n => !usedCurrent.has(`${n.scope.key}::${n.id}`))

  const isMatchCandidate = (node: ScopedNode) => {
    const type = nodeTypeOf(node.node)
    return isNoteNode(type) || /loader/i.test(type)
  }

  for (const base of remainingBase) {
    if (!isMatchCandidate(base)) continue
    const match = remainingCurrent.find(
      c =>
        !usedCurrent.has(`${c.scope.key}::${c.id}`) &&
        c.id === base.id &&
        isMatchCandidate(c) &&
        nodeTypeOf(c.node) === nodeTypeOf(base.node)
    )
    if (!match) continue
    paired.push({ base, current: match })
    usedBase.add(`${base.scope.key}::${base.id}`)
    usedCurrent.add(`${match.scope.key}::${match.id}`)
  }

  // Notes: match remaining by title across scopes
  for (const base of remainingBase) {
    if (usedBase.has(`${base.scope.key}::${base.id}`)) continue
    if (!isNoteNode(nodeTypeOf(base.node))) continue
    const title = nodeTitleOf(base.node)
    if (!title) continue
    const match = remainingCurrent.find(
      c =>
        !usedCurrent.has(`${c.scope.key}::${c.id}`) &&
        isNoteNode(nodeTypeOf(c.node)) &&
        nodeTitleOf(c.node) === title
    )
    if (!match) continue
    paired.push({ base, current: match })
    usedBase.add(`${base.scope.key}::${base.id}`)
    usedCurrent.add(`${match.scope.key}::${match.id}`)
  }

  const baseOnly = baseNodes.filter(n => !usedBase.has(`${n.scope.key}::${n.id}`))
  const currentOnly = currentNodes.filter(n => !usedCurrent.has(`${n.scope.key}::${n.id}`))

  return { paired, baseOnly, currentOnly }
}

function summarizeNodeOther(
  base: ScopedNode,
  current: ScopedNode
): string[] {
  const parts: string[] = []
  const b = base.node
  const c = current.node

  if (nodeTypeOf(b) !== nodeTypeOf(c)) {
    parts.push(`type: ${nodeTypeOf(b)} → ${nodeTypeOf(c)}`)
  }
  if ((nodeTitleOf(b) || '') !== (nodeTitleOf(c) || '')) {
    parts.push(`title: ${nodeTitleOf(b) || '(none)'} → ${nodeTitleOf(c) || '(none)'}`)
  }
  if (!valuesEqual(b.mode, c.mode) && (b.mode !== undefined || c.mode !== undefined)) {
    parts.push(`mode: ${stableStringify(b.mode)} → ${stableStringify(c.mode)}`)
  }

  const countLinks = (node: Record<string, unknown>, field: 'inputs' | 'outputs') => {
    const arr = node[field]
    if (!Array.isArray(arr)) return 0
    let linked = 0
    for (const item of arr) {
      const rec = asRecord(item)
      if (!rec) continue
      if (rec.link != null || (Array.isArray(rec.links) && rec.links.length > 0)) linked++
    }
    return linked
  }

  const bi = Array.isArray(b.inputs) ? b.inputs.length : 0
  const ci = Array.isArray(c.inputs) ? c.inputs.length : 0
  const bo = Array.isArray(b.outputs) ? b.outputs.length : 0
  const co = Array.isArray(c.outputs) ? c.outputs.length : 0
  if (bi !== ci || bo !== co) {
    parts.push(`ports: inputs ${bi}→${ci}, outputs ${bo}→${co}`)
  }

  const bli = countLinks(b, 'inputs')
  const cli = countLinks(c, 'inputs')
  const blo = countLinks(b, 'outputs')
  const clo = countLinks(c, 'outputs')
  if (bli !== cli || blo !== clo) {
    parts.push(`links: in ${bli}→${cli}, out ${blo}→${clo}`)
  }

  // Other non-noise property keys on the node
  const keys = new Set([...Object.keys(b), ...Object.keys(c)])
  for (const key of [...keys].sort()) {
    if (NODE_NOISE_FIELDS.has(key)) continue
    if (key === 'id' || key === 'type' || key === 'title' || key === 'mode') continue
    if (valuesEqual(b[key], c[key])) continue
    parts.push(`${key} changed`)
  }

  return parts
}

function compareTopLevel(baseDoc: Record<string, unknown>, currentDoc: Record<string, unknown>): OtherChange[] {
  const changes: OtherChange[] = []
  const keys = new Set([...Object.keys(baseDoc), ...Object.keys(currentDoc)])
  for (const key of [...keys].sort()) {
    if (TOP_LEVEL_NOISE.has(key)) continue
    if (key === 'nodes' || key === 'definitions') continue
    if (valuesEqual(baseDoc[key], currentDoc[key])) continue
    changes.push({
      kind: 'other',
      summary: `Top-level "${key}" changed`
    })
  }

  const baseDefs = asRecord(baseDoc.definitions)
  const curDefs = asRecord(currentDoc.definitions)
  const baseSgs = Array.isArray(baseDefs?.subgraphs) ? baseDefs!.subgraphs : []
  const curSgs = Array.isArray(curDefs?.subgraphs) ? curDefs!.subgraphs : []
  const baseIds = new Set(
    baseSgs.map((sg) => {
      const r = asRecord(sg)
      return r ? String(r.id ?? r.name ?? '') : ''
    }).filter(Boolean)
  )
  const curIds = new Set(
    curSgs.map((sg) => {
      const r = asRecord(sg)
      return r ? String(r.id ?? r.name ?? '') : ''
    }).filter(Boolean)
  )
  for (const id of curIds) {
    if (!baseIds.has(id)) {
      changes.push({ kind: 'other', summary: `Subgraph added: ${id}` })
    }
  }
  for (const id of baseIds) {
    if (!curIds.has(id)) {
      changes.push({ kind: 'other', summary: `Subgraph removed: ${id}` })
    }
  }

  return changes
}

function buildSummary(changes: TemplateChange[]): DiffSummary {
  const summary = emptySummary()
  for (const change of changes) {
    switch (change.kind) {
      case 'note':
        summary.noteChanges++
        break
      case 'widget':
        summary.widgetChanges++
        break
      case 'models':
        summary.modelChanges++
        break
      case 'node_added':
        summary.nodeAdded++
        break
      case 'node_removed':
        summary.nodeRemoved++
        break
      case 'other':
        summary.otherChanges++
        break
    }
  }
  return summary
}

const KIND_ORDER: Record<ChangeKind, number> = {
  note: 0,
  widget: 1,
  models: 2,
  node_added: 3,
  node_removed: 4,
  other: 5
}

function sortChanges(changes: TemplateChange[]): TemplateChange[] {
  return [...changes].sort((a, b) => {
    const kd = KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
    if (kd !== 0) return kd
    const aScope = 'scope' in a && a.scope ? a.scope.label : ''
    const bScope = 'scope' in b && b.scope ? b.scope.label : ''
    if (aScope !== bScope) return aScope.localeCompare(bScope)
    const aId = 'nodeId' in a && a.nodeId != null ? String(a.nodeId) : ''
    const bId = 'nodeId' in b && b.nodeId != null ? String(b.nodeId) : ''
    if (aId !== bId) return aId.localeCompare(bId, undefined, { numeric: true })
    return 0
  })
}

/**
 * Diff two template workflow documents.
 * `baseDoc` null => new file; `currentDoc` null => deleted; both equal => unchanged.
 */
export function diffTemplateWorkflow(
  baseDoc: unknown | null,
  currentDoc: unknown | null
): TemplateWorkflowDiffResult {
  if (baseDoc == null && currentDoc == null) {
    return { status: 'unchanged', summary: emptySummary(), changes: [] }
  }

  if (baseDoc == null && currentDoc != null) {
    return {
      status: 'new',
      summary: emptySummary(),
      changes: [],
      overview: {
        nodeCount: countNodes(currentDoc),
        noteTitles: collectNoteTitles(currentDoc)
      }
    }
  }

  if (baseDoc != null && currentDoc == null) {
    return {
      status: 'deleted',
      summary: emptySummary(),
      changes: [],
      overview: {
        nodeCount: countNodes(baseDoc),
        noteTitles: collectNoteTitles(baseDoc)
      }
    }
  }

  if (valuesEqual(baseDoc, currentDoc)) {
    return { status: 'unchanged', summary: emptySummary(), changes: [] }
  }

  const baseNodes = collectScopedNodes(baseDoc)
  const currentNodes = collectScopedNodes(currentDoc)
  const { paired, baseOnly, currentOnly } = pairNodes(baseNodes, currentNodes)

  const changes: TemplateChange[] = []

  for (const { base, current } of paired) {
    if (!base || !current) continue
    const scope = current.scope
    const type = nodeTypeOf(current.node)
    const id = current.id
    const title = nodeTitleOf(current.node)

    if (isNoteNode(type) || isNoteNode(nodeTypeOf(base.node))) {
      const oldText = extractNoteText(base.node)
      const newText = extractNoteText(current.node)
      const oldTitle = nodeTitleOf(base.node)
      const newTitle = nodeTitleOf(current.node)
      if (oldText !== newText || (oldTitle || '') !== (newTitle || '')) {
        const { lines, addedLines, removedLines } = computeLineDiff(oldText, newText)
        changes.push({
          kind: 'note',
          action: 'modified',
          scope,
          nodeId: id,
          nodeType: type || nodeTypeOf(base.node),
          oldTitle,
          newTitle,
          oldText,
          newText,
          lines,
          addedLines,
          removedLines
        })
      }
      // Still check models on note nodes? Usually none. Skip widgets for notes.
      const modelsDiff = diffModelLists(
        asRecord(base.node.properties)?.models,
        asRecord(current.node.properties)?.models
      )
      if (modelsDiff) {
        changes.push({
          kind: 'models',
          scope,
          nodeId: id,
          nodeType: type,
          title,
          ...modelsDiff
        })
      }
      continue
    }

    // Widget value changes
    const widgetPending = collectWidgetTransitions(base.node, current.node)
    for (const item of mergeWidgetTransitions(widgetPending)) {
      changes.push({
        kind: 'widget',
        scope,
        nodeId: id,
        nodeType: type,
        title,
        labels: item.labels,
        oldValue: item.oldValue,
        newValue: item.newValue,
        oldDisplay: stableStringify(item.oldValue),
        newDisplay: stableStringify(item.newValue)
      })
    }

    // properties.models
    const modelsDiff = diffModelLists(
      asRecord(base.node.properties)?.models,
      asRecord(current.node.properties)?.models
    )
    if (modelsDiff) {
      changes.push({
        kind: 'models',
        scope,
        nodeId: id,
        nodeType: type,
        title,
        ...modelsDiff
      })
    }

    const otherParts = summarizeNodeOther(base, current)
    if (otherParts.length > 0) {
      changes.push({
        kind: 'other',
        summary: otherParts.join('; '),
        scope,
        nodeId: id,
        nodeType: type,
        title
      })
    }
  }

  for (const node of baseOnly) {
    const type = nodeTypeOf(node.node)
    if (isNoteNode(type)) {
      const text = extractNoteText(node.node)
      changes.push({
        kind: 'note',
        action: 'deleted',
        scope: node.scope,
        nodeId: node.id,
        nodeType: type,
        oldTitle: nodeTitleOf(node.node),
        newTitle: null,
        oldText: text,
        newText: '',
        lines: splitLines(text).map(line => ({ type: 'removed' as const, text: line })),
        addedLines: 0,
        removedLines: splitLines(text).length
      })
    } else {
      changes.push({
        kind: 'node_removed',
        scope: node.scope,
        nodeId: node.id,
        nodeType: type,
        title: nodeTitleOf(node.node)
      })
    }
  }

  for (const node of currentOnly) {
    const type = nodeTypeOf(node.node)
    if (isNoteNode(type)) {
      const text = extractNoteText(node.node)
      changes.push({
        kind: 'note',
        action: 'added',
        scope: node.scope,
        nodeId: node.id,
        nodeType: type,
        oldTitle: null,
        newTitle: nodeTitleOf(node.node),
        oldText: '',
        newText: text,
        lines: splitLines(text).map(line => ({ type: 'added' as const, text: line })),
        addedLines: splitLines(text).length,
        removedLines: 0
      })
    } else {
      changes.push({
        kind: 'node_added',
        scope: node.scope,
        nodeId: node.id,
        nodeType: type,
        title: nodeTitleOf(node.node)
      })
    }
  }

  const baseRoot = asRecord(baseDoc)
  const currentRoot = asRecord(currentDoc)
  if (baseRoot && currentRoot) {
    changes.push(...compareTopLevel(baseRoot, currentRoot))
  }

  const sorted = sortChanges(changes)
  return {
    status: 'modified',
    summary: buildSummary(sorted),
    changes: sorted
  }
}
