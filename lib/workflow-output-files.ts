/**
 * Scan ComfyUI workflow graphs for output save/preview nodes.
 * Node ids and extensions taken from comfy-core:
 * - comfy_extras/nodes_save_3d.py (SaveGLB, Save3DAdvanced, SaveGaussianSplat, SavePointCloud)
 * - comfy_extras/nodes_load_3d.py (Preview3D, Preview3DAdvanced)
 */

export interface WorkflowOutputFileRef {
  filename: string
  nodeId: number | string
  nodeType: string
  mediaType: string
  exists: boolean
}

/** Output nodes the panel lists under "Output Files (Optional)". Keep Save3DModel for archived workflows. */
export const OUTPUT_NODE_TYPES = [
  'SaveImage',
  'SaveImageAdvanced',
  'SaveVideo',
  'SaveAudio',
  'SaveAudioMP3',
  'VHS_VideoCombine',
  'Save3DModel',
  'SaveGLB',
  'Save3DAdvanced',
  'SaveGaussianSplat',
  'SavePointCloud',
  'Preview3D',
  'Preview3DAdvanced',
  'PreviewAudio',
  'SaveSVGNode',
] as const

const OUTPUT_NODE_TYPE_SET = new Set<string>(OUTPUT_NODE_TYPES)

/** Preview nodes have no filename prefix; listed for upload discovery only. */
const PREVIEW_OUTPUT_TYPES = new Set([
  'Preview3D',
  'Preview3DAdvanced',
  'PreviewAudio',
])

/**
 * Fixed save extensions from each node's schema / execute path when there is no format widget.
 * SaveGLB → .glb; SavePointCloud tooltip → .ply; SaveGaussianSplat upstream SplatToFile3D defaults to ply;
 * Save3DAdvanced/_save_file3d_to_output → model_3d.format or "glb".
 */
const FIXED_OUTPUT_EXTENSION: Record<string, string> = {
  SaveImage: 'png',
  SaveAudio: 'flac',
  SaveAudioMP3: 'mp3',
  SaveSVGNode: 'svg',
  SaveGLB: 'glb',
  Save3DModel: 'glb',
  Save3DAdvanced: 'glb',
  SaveGaussianSplat: 'ply',
  SavePointCloud: 'ply',
}

/** Nodes whose widgets include an explicit format combo after filename_prefix. */
const FORMAT_WIDGET_TYPES = new Set(['SaveImageAdvanced', 'SaveVideo'])

const MEDIA_TYPE_BY_NODE: Record<string, string> = {
  SaveImage: 'image',
  SaveImageAdvanced: 'image',
  SaveSVGNode: 'image',
  SaveVideo: 'video',
  VHS_VideoCombine: 'video',
  SaveAudio: 'audio',
  SaveAudioMP3: 'audio',
  PreviewAudio: 'audio',
  Save3DModel: '3d',
  SaveGLB: '3d',
  Save3DAdvanced: '3d',
  SaveGaussianSplat: '3d',
  SavePointCloud: '3d',
  Preview3D: '3d',
  Preview3DAdvanced: '3d',
}

export function getMediaTypeFromNodeType(nodeType: string): string {
  if (MEDIA_TYPE_BY_NODE[nodeType]) return MEDIA_TYPE_BY_NODE[nodeType]
  const lowerType = nodeType.toLowerCase()
  if (lowerType.includes('image')) return 'image'
  if (lowerType.includes('video')) return 'video'
  if (lowerType.includes('audio')) return 'audio'
  if (lowerType.includes('3d') || lowerType.includes('model') || lowerType.includes('glb') || lowerType.includes('splat') || lowerType.includes('pointcloud')) {
    return '3d'
  }
  if (lowerType.includes('svg')) return 'image'
  return 'image'
}

function readNamedWidgets(node: { widgets_values_named?: unknown }): Record<string, unknown> | null {
  const named = node.widgets_values_named
  if (named && typeof named === 'object' && !Array.isArray(named)) {
    return named as Record<string, unknown>
  }
  return null
}

function normalizeExtension(raw: unknown, fallback: string): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim().replace(/^\./, '')
    if (trimmed && trimmed.toLowerCase() !== 'auto') return trimmed
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const formatField = (raw as Record<string, unknown>).format
    if (typeof formatField === 'string') {
      const trimmed = formatField.trim().replace(/^\./, '')
      if (trimmed && trimmed.toLowerCase() !== 'auto') return trimmed
    }
  }
  return fallback
}

/**
 * Infer output filename hint: "<prefix>.<ext>".
 * Prefix from widgets_values_named.filename_prefix or widgets_values[0].
 * Extension from format widget when present, else fixed schema defaults.
 * Preview nodes return "".
 */
export function extractOutputFilenameHint(node: {
  type: string
  widgets_values?: unknown
  widgets_values_named?: unknown
}): string {
  if (PREVIEW_OUTPUT_TYPES.has(node.type)) return ''

  const named = readNamedWidgets(node)
  const widgetsValues = node.widgets_values

  let prefix = ''
  if (named && typeof named.filename_prefix === 'string') {
    prefix = named.filename_prefix.trim()
  } else if (Array.isArray(widgetsValues) && widgetsValues.length > 0 && typeof widgetsValues[0] === 'string') {
    prefix = widgetsValues[0].trim()
  }

  if (!prefix) return ''

  let extension = FIXED_OUTPUT_EXTENSION[node.type] || ''

  if (FORMAT_WIDGET_TYPES.has(node.type) || node.type === 'SaveImageAdvanced') {
    const namedFormat = named?.format
    if (namedFormat !== undefined) {
      extension = normalizeExtension(namedFormat, extension || 'png')
    } else if (Array.isArray(widgetsValues) && widgetsValues.length > 1) {
      extension = normalizeExtension(widgetsValues[1], extension || 'png')
    } else if (!extension) {
      extension = 'png'
    }
  }

  if (!extension) return prefix
  return `${prefix}.${extension}`
}

const MAX_EXPANDED_NODES = 5000

export interface ExpandedWorkflowNode {
  /** Top-level node id, or outermost subgraph instance id when nested. */
  nodeId: number | string
  node: {
    id?: number | string
    type?: string
    widgets_values?: unknown
    widgets_values_named?: unknown
    [key: string]: unknown
  }
}

/**
 * Walk workflow nodes, expanding subgraph instances (type === definitions.subgraphs[].id).
 * Nested nodes report the top-level subgraph instance id. Cycle-guarded; capped at 5000.
 */
export function expandWorkflowNodes(data: {
  nodes?: unknown
  definitions?: { subgraphs?: unknown }
}): ExpandedWorkflowNode[] {
  const topNodes = Array.isArray(data.nodes) ? data.nodes : []
  const subgraphList = Array.isArray(data.definitions?.subgraphs)
    ? data.definitions!.subgraphs
    : []

  const subgraphById = new Map<string, { nodes?: unknown[] }>()
  for (const sg of subgraphList) {
    if (!sg || typeof sg !== 'object') continue
    const id = (sg as { id?: unknown }).id
    if (typeof id === 'string') {
      subgraphById.set(id, sg as { nodes?: unknown[] })
    }
  }

  const result: ExpandedWorkflowNode[] = []
  const visiting = new Set<string>()

  const walk = (nodes: unknown[], topInstanceId: number | string | null) => {
    for (const raw of nodes) {
      if (result.length >= MAX_EXPANDED_NODES) return
      if (!raw || typeof raw !== 'object') continue

      const node = raw as ExpandedWorkflowNode['node']
      const nodeType = node.type
      if (typeof nodeType !== 'string') continue

      const subgraph = subgraphById.get(nodeType)
      if (subgraph) {
        if (visiting.has(nodeType)) continue
        visiting.add(nodeType)
        const instanceId =
          topInstanceId !== null
            ? topInstanceId
            : (node.id as number | string)
        walk(Array.isArray(subgraph.nodes) ? subgraph.nodes : [], instanceId)
        visiting.delete(nodeType)
        continue
      }

      const nodeId = topInstanceId !== null ? topInstanceId : (node.id as number | string)
      result.push({ nodeId, node })
    }
  }

  walk(topNodes, null)
  return result
}

/** Parse workflow JSON string and return output file refs for known save/preview nodes. */
export function parseWorkflowForOutputFiles(workflowJson: string): WorkflowOutputFileRef[] {
  try {
    const data = JSON.parse(workflowJson)
    const expanded = expandWorkflowNodes(data)
    const refs: WorkflowOutputFileRef[] = []
    const seen = new Set<string>()

    for (const { nodeId, node } of expanded) {
      const nodeType = node.type
      if (typeof nodeType !== 'string' || !OUTPUT_NODE_TYPE_SET.has(nodeType)) continue

      const filename = extractOutputFilenameHint(node as Parameters<typeof extractOutputFilenameHint>[0])
      const dedupeKey = `${String(nodeId)}::${filename}`
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)

      refs.push({
        filename,
        nodeId,
        nodeType,
        mediaType: getMediaTypeFromNodeType(nodeType),
        exists: false,
      })
    }

    return refs
  } catch (error) {
    console.error('Failed to parse workflow JSON for outputs:', error)
    return []
  }
}
