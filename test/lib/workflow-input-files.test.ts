import { describe, expect, it } from 'vitest'
import { parseWorkflowForInputFiles } from '../../lib/workflow-input-files'
import { parseWorkflowForOutputFiles } from '../../lib/workflow-output-files'

describe('parseWorkflowForInputFiles', () => {
  it('detects LoadImage and Load3DAdvanced with exact filenames and media types', () => {
    const json = JSON.stringify({
      nodes: [
        { id: 14, type: 'LoadImage', widgets_values: ['sir_frog.png', 'image'] },
        { id: 234, type: 'Load3DAdvanced', widgets_values: ['sir_frog.obj', '', 1024, 1024] },
      ],
    })
    const refs = parseWorkflowForInputFiles(json)
    expect(refs).toHaveLength(2)

    const image = refs.find(r => r.nodeType === 'LoadImage')
    expect(image).toBeDefined()
    expect(image!.filename).toBe('sir_frog.png')
    expect(image!.mediaType).toBe('image')
    expect(image!.nodeId).toBe(14)

    const model = refs.find(r => r.nodeType === 'Load3DAdvanced')
    expect(model).toBeDefined()
    expect(model!.filename).toBe('sir_frog.obj')
    expect(model!.mediaType).toBe('3d')
    expect(model!.nodeId).toBe(234)
  })

  it('skips Load3DAdvanced with empty string or none model_file', () => {
    const json = JSON.stringify({
      nodes: [
        { id: 1, type: 'Load3DAdvanced', widgets_values: ['', '', 1024, 1024] },
        { id: 2, type: 'Load3DAdvanced', widgets_values: ['none', '', 512, 512] },
        { id: 3, type: 'Load3DAdvanced', widgets_values: ['NONE', '', 512, 512] },
        { id: 4, type: 'Load3DAdvanced', widgets_values: ['   ', '', 512, 512] },
      ],
    })
    expect(parseWorkflowForInputFiles(json)).toHaveLength(0)
  })

  it('reports subgraph-internal LoadImage with the top-level instance node id', () => {
    const subgraphId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
    const json = JSON.stringify({
      nodes: [
        { id: 99, type: subgraphId },
      ],
      definitions: {
        subgraphs: [
          {
            id: subgraphId,
            nodes: [
              { id: 1, type: 'LoadImage', widgets_values: ['inside.png'] },
            ],
          },
        ],
      },
    })
    const refs = parseWorkflowForInputFiles(json)
    expect(refs).toHaveLength(1)
    expect(refs[0].filename).toBe('inside.png')
    expect(refs[0].nodeType).toBe('LoadImage')
    expect(refs[0].nodeId).toBe(99)
  })

  it('still detects Load3D', () => {
    const json = JSON.stringify({
      nodes: [
        { id: 7, type: 'Load3D', widgets_values: ['mesh.glb', '', 1024, 1024] },
      ],
    })
    const refs = parseWorkflowForInputFiles(json)
    expect(refs).toHaveLength(1)
    expect(refs[0].nodeType).toBe('Load3D')
    expect(refs[0].filename).toBe('mesh.glb')
    expect(refs[0].mediaType).toBe('3d')
  })
})

describe('parseWorkflowForOutputFiles subgraph expansion', () => {
  it('returns SaveGLB inside a subgraph definition via shared expansion', () => {
    const subgraphId = 'bbbbbbbb-cccc-dddd-eeee-ffffffffffff'
    const json = JSON.stringify({
      nodes: [
        { id: 42, type: subgraphId },
      ],
      definitions: {
        subgraphs: [
          {
            id: subgraphId,
            nodes: [
              { id: 1, type: 'SaveGLB', widgets_values: ['out/model', ''] },
            ],
          },
        ],
      },
    })
    const refs = parseWorkflowForOutputFiles(json)
    expect(refs).toHaveLength(1)
    expect(refs[0].nodeType).toBe('SaveGLB')
    expect(refs[0].nodeId).toBe(42)
    expect(refs[0].filename).toBe('out/model.glb')
    expect(refs[0].mediaType).toBe('3d')
  })
})
