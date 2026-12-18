import { describe, expect, it } from 'vitest'
import { analyzeWorkflowModelLinks, normalizeWhitelist } from '../../lib/model-link-scan/analyze'

const SG_ID = '11111111-1111-1111-1111-111111111111'
const whitelist = normalizeWhitelist()

function staleSubgraphWorkflow() {
  return {
    nodes: [
      {
        id: 12,
        type: SG_ID,
        widgets_values: ['used_on_instance.safetensors'],
        properties: {}
      }
    ],
    definitions: {
      subgraphs: [
        {
          id: SG_ID,
          inputs: [
            {
              name: 'unet_name',
              type: 'COMBO',
              linkIds: [53]
            }
          ],
          nodes: [
            {
              id: 1,
              type: 'UNETLoader',
              inputs: [
                { name: 'unet_name', type: 'COMBO', link: 53 }
              ],
              properties: {
                models: [
                  {
                    name: 'leftover_old.safetensors',
                    url: 'https://example.com/leftover_old.safetensors',
                    directory: 'diffusion_models'
                  }
                ]
              },
              widgets_values: ['leftover_old.safetensors']
            }
          ]
        }
      ]
    }
  }
}

function matchedSubgraphWorkflow() {
  const data = staleSubgraphWorkflow()
  const inner = data.definitions.subgraphs[0].nodes[0]
  inner.widgets_values = ['used_on_instance.safetensors']
  inner.properties.models[0] = {
    name: 'used_on_instance.safetensors',
    url: 'https://example.com/used_on_instance.safetensors',
    directory: 'diffusion_models'
  }
  return data
}

describe('model-link-scan', () => {
  it('fails when instance model and inner definition disagree', () => {
    const result = analyzeWorkflowModelLinks('stale', staleSubgraphWorkflow(), whitelist)
    expect(result.status).toBe('error')
    expect(result.issues.some(issue =>
      issue.kind === 'subgraph_missing_urls'
      && issue.models?.[0] === 'used_on_instance.safetensors'
    )).toBe(true)
    expect(result.issues.some(issue =>
      issue.kind === 'subgraph_stale_definition'
      && issue.models?.[0] === 'used_on_instance.safetensors'
    )).toBe(true)
  })

  it('passes when inner loader documents the instance model', () => {
    const result = analyzeWorkflowModelLinks('ok', matchedSubgraphWorkflow(), whitelist)
    expect(result.status).toBe('warning')
    expect(result.issues.filter(issue => issue.severity !== 'warning')).toHaveLength(0)
  })

  it('lets an instance-owned URL cover a multi-instance override', () => {
    const data = staleSubgraphWorkflow()
    data.nodes[0].properties = {
      models: [
        {
          name: 'used_on_instance.safetensors',
          url: 'https://example.com/used_on_instance.safetensors',
          directory: 'diffusion_models'
        }
      ]
    }
    const result = analyzeWorkflowModelLinks('multi', data, whitelist)
    expect(result.issues.filter(issue =>
      issue.kind === 'subgraph_missing_urls' || issue.kind === 'subgraph_stale_definition'
    )).toHaveLength(0)
  })

  it('skips ignored inner loaders such as SeedVR2', () => {
    const data = staleSubgraphWorkflow()
    data.definitions.subgraphs[0].nodes[0].type = 'SeedVR2LoadDiTModel'
    const result = analyzeWorkflowModelLinks('seedvr2', data, whitelist)
    expect(result.issues.filter(issue =>
      issue.kind === 'subgraph_missing_urls' || issue.kind === 'subgraph_stale_definition'
    )).toHaveLength(0)
  })

  it('flags top-level loaders missing properties.models', () => {
    const result = analyzeWorkflowModelLinks('missing', {
      nodes: [{
        id: 3,
        type: 'UNETLoader',
        widgets_values: ['model.safetensors'],
        properties: {}
      }]
    }, whitelist)
    expect(result.issues.some(issue => issue.kind === 'missing_properties')).toBe(true)
  })

  it('flags same-node widget and properties.models mismatch', () => {
    const result = analyzeWorkflowModelLinks('mismatch', {
      nodes: [{
        id: 3,
        type: 'UNETLoader',
        widgets_values: ['new.safetensors'],
        properties: {
          models: [{
            name: 'old.safetensors',
            url: 'https://example.com/old.safetensors'
          }]
        }
      }]
    }, whitelist)
    expect(result.issues.some(issue => issue.kind === 'widget_property_mismatch')).toBe(true)
  })

  it('flags widgets_values_named disagreeing with widgets_values', () => {
    const result = analyzeWorkflowModelLinks('named', {
      nodes: [{
        id: 239,
        type: 'UNETLoader',
        widgets_values: ['wan_animate_2_distill_int8_convrot.safetensors', 'default'],
        widgets_values_named: { unet_name: 'wan_animate_2_int8_convrot.safetensors' },
        properties: {
          models: [{
            name: 'wan_animate_2_distill_int8_convrot.safetensors',
            url: 'https://example.com/wan_animate_2_distill_int8_convrot.safetensors'
          }]
        }
      }]
    }, whitelist)
    const issue = result.issues.find(issue => issue.kind === 'widget_named_mismatch')
    expect(issue).toBeTruthy()
    expect(issue?.models).toEqual(expect.arrayContaining([
      'wan_animate_2_distill_int8_convrot.safetensors',
      'wan_animate_2_int8_convrot.safetensors'
    ]))
  })

  it('accepts matching widgets_values_named', () => {
    const result = analyzeWorkflowModelLinks('named-ok', {
      nodes: [
        {
          id: 2,
          type: 'MarkdownNote',
          widgets_values: ['## Model Links\n\n- [good.safetensors](https://example.com/good.safetensors)']
        },
        {
          id: 1,
          type: 'UNETLoader',
          widgets_values: ['good.safetensors', 'default'],
          widgets_values_named: { unet_name: 'good.safetensors' },
          properties: {
            models: [{
              name: 'good.safetensors',
              url: 'https://example.com/good.safetensors'
            }]
          }
        }
      ]
    }, whitelist)
    expect(result.status).toBe('ok')
  })

  it('flags models the workflow loads that the model note does not mention', () => {
    const result = analyzeWorkflowModelLinks('note-missing', {
      nodes: [
        {
          id: 1,
          type: 'MarkdownNote',
          widgets_values: ['## Model Links\n\n- [a.safetensors](https://example.com/a.safetensors)']
        },
        {
          id: 2,
          type: 'UNETLoader',
          widgets_values: ['a.safetensors', 'default'],
          properties: {
            models: [{ name: 'a.safetensors', url: 'https://example.com/a.safetensors' }]
          }
        },
        {
          id: 3,
          type: 'CLIPLoader',
          widgets_values: ['b.safetensors', 'flux'],
          properties: {
            models: [{ name: 'b.safetensors', url: 'https://example.com/b.safetensors' }]
          }
        }
      ]
    }, whitelist)
    const issue = result.issues.find(issue => issue.kind === 'note_missing_model')
    expect(issue).toBeTruthy()
    expect(issue?.models).toEqual(['b.safetensors'])
  })

  it('gives a hint (not an error) when templates load models without any note', () => {
    const result = analyzeWorkflowModelLinks('no-note', {
      nodes: [{
        id: 2,
        type: 'UNETLoader',
        widgets_values: ['a.safetensors', 'default'],
        properties: {
          models: [{ name: 'a.safetensors', url: 'https://example.com/a.safetensors' }]
        }
      }]
    }, whitelist)
    expect(result.status).toBe('warning')
    const issue = result.issues.find(issue => issue.kind === 'note_not_written')
    expect(issue?.severity).toBe('warning')
    expect(issue?.models).toEqual(['a.safetensors'])
  })

  it('accepts extra model entries listed in the note (variants or alternatives)', () => {
    const result = analyzeWorkflowModelLinks('note-extra', {
      nodes: [
        {
          id: 1,
          type: 'MarkdownNote',
          widgets_values: [
            '## Model Links\n\n- [a.safetensors](https://example.com/a.safetensors)\n\n```\n📂 ComfyUI/\n├── 📂 models/\n│   ├── 📂 diffusion_models/\n│   │   ├── a.safetensors\n│   │   └── variant.safetensors\n```'
          ]
        },
        {
          id: 2,
          type: 'UNETLoader',
          widgets_values: ['a.safetensors', 'default'],
          properties: {
            models: [{ name: 'a.safetensors', url: 'https://example.com/a.safetensors' }]
          }
        }
      ]
    }, whitelist)
    expect(result.status).toBe('ok')
  })

  it('gives a hint when templates only have non-model notes', () => {
    const result = analyzeWorkflowModelLinks('tip-note', {
      nodes: [
        {
          id: 1,
          type: 'MarkdownNote',
          widgets_values: ['Keep the frame rate identical in both boxes.']
        },
        {
          id: 2,
          type: 'UNETLoader',
          widgets_values: ['a.safetensors', 'default'],
          properties: {
            models: [{ name: 'a.safetensors', url: 'https://example.com/a.safetensors' }]
          }
        }
      ]
    }, whitelist)
    expect(result.status).toBe('warning')
    expect(result.issues.some(issue => issue.kind === 'note_not_written' && issue.severity === 'warning')).toBe(true)
  })

  it('does not require models loaded by auto-download custom nodes in the note', () => {
    const result = analyzeWorkflowModelLinks('custom-loader', {
      nodes: [
        {
          id: 1,
          type: 'MarkdownNote',
          widgets_values: ['## Model Links\n\n- [a.safetensors](https://example.com/a.safetensors)']
        },
        {
          id: 2,
          type: 'UNETLoader',
          widgets_values: ['a.safetensors', 'default'],
          properties: {
            models: [{ name: 'a.safetensors', url: 'https://example.com/a.safetensors' }]
          }
        },
        {
          id: 3,
          type: 'DWPreprocessor',
          widgets_values: ['yolox_l.onnx', 'dw-ll_ucoco_384_bs5.torchscript.pt']
        }
      ]
    }, whitelist)
    expect(result.status).toBe('ok')
  })
})
