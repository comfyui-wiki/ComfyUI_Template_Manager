import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  extractOutputFilenameHint,
  parseWorkflowForOutputFiles,
} from '../../lib/workflow-output-files'

/**
 * Real graph from the template library checkout next to this repo. Skipped when
 * that checkout is absent so the suite stays runnable on a clean machine.
 */
const ULTRATEX_WORKFLOW =
  '/Users/linmoumou/Documents/comfy/workflow_templates/templates/3d_ultratex_texture_3d_model.json'
const ULTRATEX_PREFIX = '3d/ultratex_texture_3d_model'

describe('parseWorkflowForOutputFiles', () => {
  it.skipIf(!existsSync(ULTRATEX_WORKFLOW))('detects SaveGLB plus SaveImageAdvanced outputs on ultratex PBR template', () => {
    const json = readFileSync(ULTRATEX_WORKFLOW, 'utf-8')
    const refs = parseWorkflowForOutputFiles(json)

    expect(refs).toHaveLength(4)

    const glb = refs.find(r => r.nodeType === 'SaveGLB')
    expect(glb).toBeDefined()
    expect(glb!.mediaType).toBe('3d')
    expect(glb!.filename.startsWith(ULTRATEX_PREFIX)).toBe(true)
    expect(glb!.filename.endsWith('.glb')).toBe(true)

    const images = refs.filter(r => r.nodeType === 'SaveImageAdvanced')
    expect(images).toHaveLength(3)
    expect(images.every(r => r.mediaType === 'image')).toBe(true)
    expect(images.every(r => r.filename.startsWith(ULTRATEX_PREFIX) && r.filename.endsWith('.png'))).toBe(true)
  })

  it('returns empty filename for preview nodes and null widgets_values', () => {
    const json = JSON.stringify({
      nodes: [
        { id: 1, type: 'Preview3D', widgets_values: null },
        { id: 2, type: 'Preview3DAdvanced' },
        { id: 3, type: 'SaveGLB', widgets_values: null },
      ],
    })
    const refs = parseWorkflowForOutputFiles(json)
    expect(refs).toHaveLength(3)
    expect(refs.find(r => r.nodeType === 'Preview3D')!.filename).toBe('')
    expect(refs.find(r => r.nodeType === 'Preview3DAdvanced')!.filename).toBe('')
    expect(refs.find(r => r.nodeType === 'SaveGLB')!.filename).toBe('')
  })
})

describe('extractOutputFilenameHint', () => {
  it('uses widgets_values_named.filename_prefix when present', () => {
    expect(
      extractOutputFilenameHint({
        type: 'SaveGLB',
        widgets_values: ['ignored', ''],
        widgets_values_named: { filename_prefix: '3d/from_named', image: '' },
      })
    ).toBe('3d/from_named.glb')
  })

  it('keeps SaveImageAdvanced prefix + format behaviour', () => {
    expect(
      extractOutputFilenameHint({
        type: 'SaveImageAdvanced',
        widgets_values: ['out/albedo', 'png', '8-bit'],
      })
    ).toBe('out/albedo.png')
  })
})
