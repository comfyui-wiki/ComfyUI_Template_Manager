/**
 * Scan ComfyUI workflow graphs for input load nodes (images, audio, video, 3D models).
 * 3D model_file widgets: comfy_extras/nodes_load_3d.py
 */

import {
  expandWorkflowNodes,
  getMediaTypeFromNodeType,
} from './workflow-output-files'

export interface WorkflowInputFileRef {
  filename: string
  nodeId: number | string
  nodeType: string
  mediaType: string
  exists: boolean
}

/** Input nodes the panel lists under "Input Files". Includes comfy-core 3D model_file nodes. */
export const INPUT_NODE_TYPES = [
  'LoadImage',
  'LoadAudio',
  'LoadVideo',
  'VHS_LoadVideo',
  'Load3D',
  'LoadImageMask',
  'Load3DAdvanced',
  'Preview3DAdvanced',
  'Preview3D',
  'PreviewGaussianSplat',
  'PreviewPointCloud',
] as const

const INPUT_NODE_TYPE_SET = new Set<string>(INPUT_NODE_TYPES)

/** Nodes whose primary widget is model_file (Combo upload=model, default "none"). */
const MODEL_FILE_NODE_TYPES = new Set([
  'Load3D',
  'Load3DAdvanced',
  'Preview3DAdvanced',
  'Preview3D',
  'PreviewGaussianSplat',
  'PreviewPointCloud',
])

function isBlankOrNoneModelFile(filename: string): boolean {
  const trimmed = filename.trim()
  return !trimmed || trimmed.toLowerCase() === 'none'
}

/** Parse workflow JSON string and return input file refs for known load nodes. */
export function parseWorkflowForInputFiles(workflowJson: string): WorkflowInputFileRef[] {
  try {
    const data = JSON.parse(workflowJson)
    const expanded = expandWorkflowNodes(data)
    const refs: WorkflowInputFileRef[] = []
    const seen = new Set<string>()

    for (const { nodeId, node } of expanded) {
      const nodeType = node.type
      if (typeof nodeType !== 'string' || !INPUT_NODE_TYPE_SET.has(nodeType)) continue

      const widgetsValues = node.widgets_values
      let filename: string | null = null

      if (nodeType === 'VHS_LoadVideo') {
        if (widgetsValues && typeof widgetsValues === 'object' && !Array.isArray(widgetsValues)) {
          const video = (widgetsValues as { video?: unknown }).video
          filename = typeof video === 'string' ? video : null
        }
      } else if (Array.isArray(widgetsValues) && widgetsValues.length > 0) {
        const first = widgetsValues[0]
        filename = typeof first === 'string' ? first : null
      }

      if (filename == null) continue

      if (MODEL_FILE_NODE_TYPES.has(nodeType)) {
        if (isBlankOrNoneModelFile(filename)) continue
      } else if (!filename) {
        continue
      }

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
    console.error('Failed to parse workflow JSON:', error)
    return []
  }
}
