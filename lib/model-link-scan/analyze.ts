import { UUID_RE, type ModelLinkIssue, type ModelLinkWhitelist, type TemplateModelLinkResult } from './types'

const NON_WIDGET_SLOT_TYPES = new Set([
  'IMAGE',
  'IMAGE_PATH',
  'MASK',
  'LATENT',
  'MODEL',
  'CLIP',
  'VAE',
  'CONDITIONING',
  'AUDIO',
  'VIDEO',
  'NOISE',
  'GUIDER',
  'SAMPLER',
  'SIGMAS',
  'CONTROL_NET',
  'UPSCALE_MODEL',
  'STYLE_MODEL',
  'CLIP_VISION',
  'CLIP_VISION_OUTPUT',
  'GLIGEN',
  'PHOTOMAKER',
  'MESH',
  'VOXEL',
  'HOOKS',
  'TIMESTEPS_RANGE'
])

type JsonRecord = Record<string, unknown>

function asRecord(value: unknown): JsonRecord | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  return value as JsonRecord
}

export function isSubgraphNode(nodeType: string): boolean {
  return UUID_RE.test(nodeType)
}

export function isNodeIgnored(nodeType: string, whitelist: ModelLinkWhitelist): boolean {
  const ignore = new Set(whitelist.ignoreNodeTypes.map(type => type.toLowerCase()))
  return ignore.has(nodeType.toLowerCase())
}

export function safetensorsFromWidgets(widgetsValues: unknown): string[] {
  const files: string[] = []
  let values: unknown[] = []
  if (Array.isArray(widgetsValues)) {
    values = widgetsValues
  } else if (typeof widgetsValues === 'object' && widgetsValues !== null) {
    values = Object.values(widgetsValues)
  } else {
    return files
  }
  for (const value of values) {
    if (typeof value === 'string' && value.includes('.safetensors') && value.trim()) {
      files.push(value)
    }
  }
  return files
}

export function modelEntries(properties: unknown): JsonRecord[] {
  const props = asRecord(properties)
  if (!props) return []
  const models = props.models
  if (!Array.isArray(models)) return []
  return models.filter((model): model is JsonRecord => {
    const record = asRecord(model)
    return Boolean(record && record.name)
  })
}

const MODEL_FILE_RE = /^[A-Za-z0-9_\-.+]+\.(?:safetensors|ckpt|pth|pt|onnx|bin|gguf)$/
const NOTE_NODE_TYPES = new Set(['markdownnote', 'note'])
const NOTE_TREE_FILE_RE = /[A-Za-z0-9_\-.+]+\.(?:safetensors|ckpt|pth|pt|onnx|bin|gguf)/g
const MODEL_LINKS_HEADING_RE = /(?:^|\n)#{1,6}\s*model\s*links?\b/i
const MARKDOWN_LINK_RE = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g

function isNoteNodeType(nodeType: string): boolean {
  return NOTE_NODE_TYPES.has(nodeType.toLowerCase())
}

function baseModelName(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed || /\s/.test(trimmed)) return null
  const base = trimmed.split(/[\\/]/).pop() || ''
  return MODEL_FILE_RE.test(base) ? base : null
}

/** Model file basenames found in a widgets_values array/object or a widgets_values_named object. */
export function modelFilesFromWidgets(widgets: unknown): string[] {
  const values: unknown[] = Array.isArray(widgets)
    ? widgets
    : (widgets && typeof widgets === 'object' ? Object.values(widgets as JsonRecord) : [])
  const files: string[] = []
  for (const value of values) {
    if (typeof value !== 'string') continue
    const base = baseModelName(value)
    if (base && !files.includes(base)) files.push(base)
  }
  return files
}

function modelNamesWithUrl(models: JsonRecord[]): Set<string> {
  const names = new Set<string>()
  for (const model of models) {
    const name = model.name
    const url = model.url
    if (typeof name === 'string' && name && typeof url === 'string' && url.trim()) {
      names.add(name)
    }
  }
  return names
}

export function collectSubgraphDefs(obj: unknown, out: Record<string, JsonRecord> = {}): Record<string, JsonRecord> {
  const record = asRecord(obj)
  if (!record) return out

  const definitions = asRecord(record.definitions)
  const subgraphs = definitions?.subgraphs
  if (Array.isArray(subgraphs)) {
    for (const subgraph of subgraphs) {
      const sg = asRecord(subgraph)
      if (sg && sg.id != null) {
        const id = String(sg.id)
        out[id] = sg
        collectSubgraphDefs(sg, out)
      }
    }
  }

  const nodes = record.nodes
  if (Array.isArray(nodes)) {
    for (const node of nodes) {
      collectSubgraphDefs(node, out)
    }
  }
  return out
}

function* iterScopedNodes(data: JsonRecord): Generator<{ scope: string, node: JsonRecord }> {
  const topNodes = data.nodes
  if (Array.isArray(topNodes)) {
    for (const node of topNodes) {
      const record = asRecord(node)
      if (record) yield { scope: 'top-level', node: record }
    }
  }
  for (const [sgId, sg] of Object.entries(collectSubgraphDefs(data))) {
    const nodes = sg.nodes
    if (!Array.isArray(nodes)) continue
    for (const node of nodes) {
      const record = asRecord(node)
      if (record) yield { scope: `subgraph ${sgId}`, node: record }
    }
  }
}

function widgetSlotInputs(subgraph: JsonRecord): JsonRecord[] {
  const slots: JsonRecord[] = []
  const inputs = subgraph.inputs
  if (!Array.isArray(inputs)) return slots
  for (const input of inputs) {
    const record = asRecord(input)
    if (!record) continue
    const slotType = String(record.type || '')
    if (NON_WIDGET_SLOT_TYPES.has(slotType)) continue
    slots.push(record)
  }
  return slots
}

function instanceWidgetPairs(instance: JsonRecord, subgraph: JsonRecord): Array<{ slot: JsonRecord | null, value: unknown }> {
  const widgets = instance.widgets_values
  const slots = widgetSlotInputs(subgraph)
  if (typeof widgets === 'object' && widgets !== null && !Array.isArray(widgets)) {
    const dict = widgets as Record<string, unknown>
    const pairs: Array<{ slot: JsonRecord | null, value: unknown }> = []
    const used = new Set<string>()
    for (const slot of slots) {
      const name = slot.name
      if (typeof name === 'string' && name in dict) {
        pairs.push({ slot, value: dict[name] })
        used.add(name)
      }
    }
    for (const [name, value] of Object.entries(dict)) {
      if (!used.has(name)) pairs.push({ slot: null, value })
    }
    return pairs
  }
  if (Array.isArray(widgets) && widgets.length === slots.length) {
    return slots.map((slot, index) => ({ slot, value: widgets[index] }))
  }
  if (Array.isArray(widgets)) {
    return widgets.map(value => ({ slot: null, value }))
  }
  return []
}

function findInnerNodeForInput(subgraph: JsonRecord, inputDef: JsonRecord | null): JsonRecord | null {
  if (!inputDef) return null
  const linkIds = inputDef.linkIds
  if (!Array.isArray(linkIds) || linkIds.length === 0) return null
  const linkSet = new Set(linkIds)
  const nodes = subgraph.nodes
  if (!Array.isArray(nodes)) return null
  for (const node of nodes) {
    const record = asRecord(node)
    if (!record) continue
    const inputs = record.inputs
    if (!Array.isArray(inputs)) continue
    for (const input of inputs) {
      const inp = asRecord(input)
      if (inp && linkSet.has(inp.link as never)) return record
    }
  }
  return null
}

function collectDefinitionModelEntries(
  sgId: string,
  defs: Record<string, JsonRecord>,
  seen = new Set<string>()
): JsonRecord[] {
  if (seen.has(sgId)) return []
  seen.add(sgId)
  const sg = defs[sgId]
  if (!sg) return []
  const entries: JsonRecord[] = []
  const nodes = sg.nodes
  if (!Array.isArray(nodes)) return entries
  for (const node of nodes) {
    const record = asRecord(node)
    if (!record) continue
    entries.push(...modelEntries(record.properties))
    const nodeType = String(record.type || '')
    if (isSubgraphNode(nodeType)) {
      entries.push(...collectDefinitionModelEntries(nodeType, defs, seen))
    }
  }
  return entries
}

function nodeId(node: JsonRecord): string {
  return node.id == null ? 'unknown' : String(node.id)
}

function analyzeMatching(
  data: JsonRecord,
  issues: ModelLinkIssue[],
  whitelist: ModelLinkWhitelist
) {
  for (const { scope, node } of iterScopedNodes(data)) {
    const nodeType = String(node.type || '')
    const files = safetensorsFromWidgets(node.widgets_values)
    if (files.length === 0) continue
    if (nodeType.toLowerCase() === 'markdownnote' || nodeType.toLowerCase() === 'note') continue
    if (isNodeIgnored(nodeType, whitelist)) continue
    if (isSubgraphNode(nodeType)) continue

    const properties = asRecord(node.properties)
    const propertiesModels = Array.isArray(properties?.models) ? properties.models : []
    const inSubgraphDef = scope.startsWith('subgraph ')

    if (propertiesModels.length > 0) {
      const widgetNames = new Set(files)
      const propertyNames = new Set(
        propertiesModels
          .map(model => asRecord(model)?.name)
          .filter((name): name is string => typeof name === 'string' && name !== '')
      )
      const missingInProperties = [...widgetNames].filter(name => !propertyNames.has(name))
      const extraInProperties = [...propertyNames].filter(name => !widgetNames.has(name))
      if (missingInProperties.length > 0 || extraInProperties.length > 0) {
        const parts: string[] = []
        if (missingInProperties.length > 0) {
          parts.push(`in widgets_values but missing in properties.models: ${missingInProperties.join(', ')}`)
        }
        if (extraInProperties.length > 0) {
          parts.push(`in properties.models but missing in widgets_values: ${extraInProperties.join(', ')}`)
        }
        issues.push({
          kind: 'widget_property_mismatch',
          nodeId: nodeId(node),
          nodeType,
          scope,
          models: [...missingInProperties, ...extraInProperties],
          message: `Node ${nodeId(node)} (${nodeType}) [${scope}] ${parts.join('; ')}`,
          details: [
            ...(missingInProperties.length > 0
              ? [{ label: 'Missing in properties.models', values: missingInProperties }]
              : []),
            ...(extraInProperties.length > 0
              ? [{ label: 'Only in properties.models', values: extraInProperties }]
              : [])
          ]
        })
      }
    } else if (!inSubgraphDef) {
      issues.push({
        kind: 'missing_properties',
        nodeId: nodeId(node),
        nodeType,
        scope,
        models: files,
        message: `Node ${nodeId(node)} (${nodeType}) [${scope}] missing properties.models for: ${files.join(', ')}`,
        details: [{ label: 'Missing properties.models for', values: files }]
      })
    }
  }
}

function analyzeSubgraphInstances(
  data: JsonRecord,
  issues: ModelLinkIssue[],
  whitelist: ModelLinkWhitelist
) {
  const defs = collectSubgraphDefs(data)
  if (Object.keys(defs).length === 0) return

  for (const { scope, node: instance } of iterScopedNodes(data)) {
    const nodeType = String(instance.type || '')
    if (!isSubgraphNode(nodeType)) continue
    if (isNodeIgnored(nodeType, whitelist)) continue

    const instanceModels = safetensorsFromWidgets(instance.widgets_values)
    if (instanceModels.length === 0) continue

    const instanceEntries = modelEntries(instance.properties)
    const instanceNamed = modelNamesWithUrl(instanceEntries)
    const definitionEntries = collectDefinitionModelEntries(nodeType, defs)
    const catalog = new Set([...instanceNamed, ...modelNamesWithUrl(definitionEntries)])
    const subgraph = defs[nodeType]

    const ignoredInstanceModels = new Set<string>()
    if (subgraph) {
      for (const { slot, value } of instanceWidgetPairs(instance, subgraph)) {
        if (typeof value !== 'string' || !value.includes('.safetensors') || !value.trim()) continue
        const inner = findInnerNodeForInput(subgraph, slot)
        if (!inner) continue
        const innerType = String(inner.type || '')
        if (isNodeIgnored(innerType, whitelist)) {
          ignoredInstanceModels.add(value)
          continue
        }
        const innerNames = new Set(
          modelEntries(inner.properties)
            .map(model => model.name)
            .filter((name): name is string => typeof name === 'string')
        )
        if (innerNames.has(value) || instanceNamed.has(value)) continue
        const definitionModels = [...innerNames].filter(Boolean).sort()
        issues.push({
          kind: 'subgraph_stale_definition',
          nodeId: nodeId(instance),
          nodeType,
          scope,
          models: [value],
          innerNodeId: nodeId(inner),
          innerNodeType: innerType,
          message: `Subgraph instance ${nodeId(instance)} (${nodeType}) [${scope}] uses '${value}' but inner node ${nodeId(inner)} (${innerType}) documents: ${definitionModels.length ? definitionModels.join(', ') : '[]'}`,
          details: [
            { label: 'Instance uses', values: [value] },
            { label: 'Definition documents', values: definitionModels.length ? definitionModels : ['(none)'] }
          ]
        })
      }
    }

    const missing = instanceModels.filter(name => !catalog.has(name) && !ignoredInstanceModels.has(name))
    if (missing.length > 0) {
      issues.push({
        kind: 'subgraph_missing_urls',
        nodeId: nodeId(instance),
        nodeType,
        scope,
        models: missing,
        message: `Subgraph instance ${nodeId(instance)} (${nodeType}) [${scope}] has no download URL for: ${missing.join(', ')}`,
        details: [{ label: 'Models without download URL', values: missing }]
      })
    }
  }
}

function analyzeWidgetNamedValues(
  data: JsonRecord,
  issues: ModelLinkIssue[],
  whitelist: ModelLinkWhitelist
) {
  for (const { scope, node } of iterScopedNodes(data)) {
    const nodeType = String(node.type || '')
    if (isNoteNodeType(nodeType) || isNodeIgnored(nodeType, whitelist)) continue
    const widgetsValues = node.widgets_values
    const widgetsNamed = node.widgets_values_named
    if (!Array.isArray(widgetsValues)) continue
    if (!widgetsNamed || typeof widgetsNamed !== 'object' || Array.isArray(widgetsNamed)) continue

    const valuesFiles = modelFilesFromWidgets(widgetsValues)
    const namedFiles = modelFilesFromWidgets(widgetsNamed)
    if (valuesFiles.length === 0 && namedFiles.length === 0) continue
    const a = [...valuesFiles].sort()
    const b = [...namedFiles].sort()
    if (a.join('|') === b.join('|')) continue

    issues.push({
      kind: 'widget_named_mismatch',
      nodeId: nodeId(node),
      nodeType,
      scope,
      models: [...new Set([...valuesFiles, ...namedFiles])],
      message: `Node ${nodeId(node)} (${nodeType}) [${scope}] widgets_values_named disagrees with widgets_values: widgets_values=[${a.join(', ')}], widgets_values_named=[${b.join(', ')}]`,
      details: [
        { label: 'Loaded (widgets_values)', values: a },
        { label: 'Metadata (widgets_values_named)', values: b }
      ]
    })
  }
}

function collectNoteNodes(data: JsonRecord): Array<{ node: JsonRecord, texts: string[] }> {
  const notes: Array<{ node: JsonRecord, texts: string[] }> = []
  for (const { node } of iterScopedNodes(data)) {
    if (!isNoteNodeType(String(node.type || ''))) continue
    const texts: string[] = []
    const push = (value: unknown) => {
      if (typeof value !== 'string' || !value.trim() || texts.includes(value)) return
      texts.push(value)
    }
    if (Array.isArray(node.widgets_values)) {
      for (const value of node.widgets_values) push(value)
    } else if (node.widgets_values && typeof node.widgets_values === 'object') {
      for (const value of Object.values(node.widgets_values as JsonRecord)) push(value)
    }
    const named = asRecord(node.widgets_values_named)
    if (named) {
      if (named.text !== undefined) push(named.text)
      else for (const value of Object.values(named)) push(value)
    }
    notes.push({ node, texts })
  }
  return notes
}

function noteTreeModelFiles(noteText: string): string[] {
  const names: string[] = []
  for (const match of noteText.matchAll(/```([\s\S]*?)```/g)) {
    const block = match[1]
    if (!/[├└│]/.test(block)) continue
    for (const fileMatch of block.matchAll(NOTE_TREE_FILE_RE)) {
      if (!names.includes(fileMatch[0])) names.push(fileMatch[0])
    }
  }
  return names
}

function collectLoadedModelFiles(data: JsonRecord, whitelist: ModelLinkWhitelist): string[] {
  const defs = collectSubgraphDefs(data)
  const files = new Set<string>()
  for (const { node } of iterScopedNodes(data)) {
    const nodeType = String(node.type || '')
    if (isNoteNodeType(nodeType) || isNodeIgnored(nodeType, whitelist)) continue

    let own = modelFilesFromWidgets(node.widgets_values)
    if (own.length === 0) own = modelFilesFromWidgets(node.widgets_values_named)

    if (isSubgraphNode(nodeType)) {
      const subgraph = defs[nodeType]
      if (subgraph) {
        const ignored = new Set<string>()
        for (const { slot, value } of instanceWidgetPairs(node, subgraph)) {
          if (typeof value !== 'string') continue
          const base = baseModelName(value)
          if (!base) continue
          const inner = findInnerNodeForInput(subgraph, slot)
          if (inner && isNodeIgnored(String(inner.type || ''), whitelist)) ignored.add(base)
        }
        own = own.filter(file => !ignored.has(file))
      }
    }
    for (const file of own) files.add(file)
  }
  return [...files]
}

function isModelNoteText(text: string): boolean {
  if (MODEL_LINKS_HEADING_RE.test(text)) return true
  if (noteTreeModelFiles(text).length > 0) return true
  if (new RegExp(NOTE_TREE_FILE_RE.source).test(text)) return true
  for (const match of text.matchAll(MARKDOWN_LINK_RE)) {
    if (baseModelName(match[1]) || baseModelName(match[2].split('?')[0].split('/').pop() || '')) return true
  }
  return false
}

function analyzeNoteModels(
  data: JsonRecord,
  issues: ModelLinkIssue[],
  whitelist: ModelLinkWhitelist
) {
  const notes = collectNoteNodes(data)
  const loaded = collectLoadedModelFiles(data, whitelist)

  // A workflow that embeds model values but writes no model note is a hint, not an error.
  const emitNotWritten = () => {
    if (loaded.length === 0) return
    const sorted = [...loaded].sort()
    issues.push({
      kind: 'note_not_written',
      nodeId: '-',
      nodeType: 'MarkdownNote',
      scope: 'top-level',
      models: sorted,
      severity: 'warning',
      message: `Workflow loads model file(s) without a model note: ${sorted.join(', ')}`,
      details: [{ label: 'Loaded models', values: sorted }]
    })
  }

  if (notes.length === 0) {
    emitNotWritten()
    return
  }

  const allTexts = notes.flatMap(note => note.texts)
  const noteText = allTexts.join('\n')
  // Notes that carry no model information at all (tips, controls, size notes) are
  // not model notes: there is nothing to keep complete.
  if (!noteText.trim() || !allTexts.some(isModelNoteText)) {
    emitNotWritten()
    return
  }
  const lowerNote = noteText.toLowerCase()
  const noteNode = notes.find(note => note.texts.length > 0)?.node ?? notes[0].node
  const noteNodeId = nodeId(noteNode)
  const noteNodeType = String(noteNode.type || 'MarkdownNote')

  const missing = loaded.filter(file => !lowerNote.includes(file.toLowerCase())).sort()
  if (missing.length > 0) {
    issues.push({
      kind: 'note_missing_model',
      nodeId: noteNodeId,
      nodeType: noteNodeType,
      scope: 'top-level',
      models: missing,
      message: `Model note is missing model file(s) the workflow loads: ${missing.join(', ')}`,
      details: [{ label: 'Missing from note', values: missing }]
    })
  }
}

export function analyzeWorkflowModelLinks(
  workflowName: string,
  data: unknown,
  whitelist: ModelLinkWhitelist
): TemplateModelLinkResult {
  const record = asRecord(data)
  if (!record) {
    return {
      status: 'error',
      issueCount: 1,
      issues: [{
        kind: 'invalid_json',
        nodeId: '-',
        nodeType: '-',
        scope: 'top-level',
        message: `${workflowName} is not a workflow object`
      }]
    }
  }

  const issues: ModelLinkIssue[] = []
  analyzeMatching(record, issues, whitelist)
  analyzeSubgraphInstances(record, issues, whitelist)
  analyzeWidgetNamedValues(record, issues, whitelist)
  analyzeNoteModels(record, issues, whitelist)
  const errorCount = issues.filter(issue => issue.severity !== 'warning').length
  const warningCount = issues.length - errorCount
  const status: TemplateModelLinkResult['status'] = errorCount > 0
    ? 'error'
    : (warningCount > 0 ? 'warning' : 'ok')
  return {
    status,
    issueCount: issues.length,
    errorCount,
    warningCount,
    issues
  }
}

export function analyzeWorkflowJson(
  workflowName: string,
  content: string,
  whitelist: ModelLinkWhitelist
): TemplateModelLinkResult {
  try {
    return analyzeWorkflowModelLinks(workflowName, JSON.parse(content), whitelist)
  } catch (error) {
    return {
      status: 'error',
      issueCount: 1,
      issues: [{
        kind: 'invalid_json',
        nodeId: '-',
        nodeType: '-',
        scope: 'top-level',
        message: error instanceof Error ? error.message : String(error)
      }]
    }
  }
}

export const DEFAULT_MODEL_CHECK_IGNORE_NODE_TYPES = [
  'MarkdownNote',
  'Note',
  'DownloadAndLoadSAM2Model',
  'DownloadAndLoadDepthAnythingV2Model',
  'DownloadAndLoadGIMMVFIModel',
  'OnnxDetectionModelLoader',
  'DWPreprocessor',
  'RIFE VFI',
  'FILM VFI',
  'BBoxDetectorLoader(FaceParsing)',
  'LoadSAM3Model',
  'WanVideoLoraSelectMulti',
  'WanVideoModelLoader',
  'WanVideoVAELoader',
  'LoadWanVideoT5TextEncoder',
  'MelBandRoFormerModelLoader',
  'SeedVR2LoadDiTModel',
  'SeedVR2LoadVAEModel'
]

export function normalizeWhitelist(input?: { ignoreNodeTypes?: string[] } | string[]): ModelLinkWhitelist {
  const types = Array.isArray(input)
    ? input
    : input?.ignoreNodeTypes ?? DEFAULT_MODEL_CHECK_IGNORE_NODE_TYPES
  return { ignoreNodeTypes: [...new Set(types)] }
}
