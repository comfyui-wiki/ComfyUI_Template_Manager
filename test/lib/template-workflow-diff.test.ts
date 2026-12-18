import { describe, it, expect } from 'vitest'
import {
  collapseContextRuns,
  computeLineDiff,
  diffModelLists,
  diffTemplateWorkflow,
  extractNoteText,
  mergeWidgetTransitions
} from '~/lib/template-workflow-diff'

describe('computeLineDiff', () => {
  it('reports added and removed lines with counts and context', () => {
    const oldText = ['alpha', 'keep-me', 'beta', 'gamma'].join('\n')
    const newText = ['alpha', 'keep-me', 'beta-new', 'gamma', 'delta'].join('\n')
    const { lines, addedLines, removedLines } = computeLineDiff(oldText, newText)

    expect(removedLines).toBe(1)
    expect(addedLines).toBe(2)
    expect(lines.some(l => l.type === 'removed' && l.text === 'beta')).toBe(true)
    expect(lines.some(l => l.type === 'added' && l.text === 'beta-new')).toBe(true)
    expect(lines.some(l => l.type === 'added' && l.text === 'delta')).toBe(true)
    expect(lines.some(l => l.type === 'context' && l.text === 'keep-me')).toBe(true)
  })

  it('collapses long unchanged runs', () => {
    const collapsed = collapseContextRuns(
      Array.from({ length: 10 }, (_, i) => ({ type: 'context' as const, text: `line-${i}` })),
      4
    )
    expect(collapsed.some(l => l.type === 'collapse')).toBe(true)
    const marker = collapsed.find(l => l.type === 'collapse')
    expect(marker?.count).toBe(6)
  })
})

describe('diffTemplateWorkflow', () => {
  it('diffs note text with line-level added/removed counts', () => {
    const base = {
      nodes: [
        {
          id: 1,
          type: 'MarkdownNote',
          title: 'Model Links',
          widgets_values: ['line A\nline B\nline C']
        }
      ]
    }
    const current = {
      nodes: [
        {
          id: 1,
          type: 'MarkdownNote',
          title: 'Model Links',
          widgets_values: ['line A\nline B changed\nline C\nline D']
        }
      ]
    }

    const result = diffTemplateWorkflow(base, current)
    expect(result.status).toBe('modified')
    expect(result.summary.noteChanges).toBe(1)
    expect(result.changes).toHaveLength(1)

    const note = result.changes[0]
    expect(note.kind).toBe('note')
    if (note.kind !== 'note') return
    expect(note.action).toBe('modified')
    expect(note.scope.label).toBe('Main graph')
    expect(note.removedLines).toBe(1)
    expect(note.addedLines).toBe(2)
    expect(note.lines.some(l => l.type === 'removed' && l.text === 'line B')).toBe(true)
    expect(note.lines.some(l => l.type === 'added' && l.text === 'line B changed')).toBe(true)
  })

  it('reports widgets_values index changes', () => {
    const base = {
      nodes: [
        {
          id: 10,
          type: 'UNETLoader',
          widgets_values: ['old.safetensors', 'default']
        }
      ]
    }
    const current = {
      nodes: [
        {
          id: 10,
          type: 'UNETLoader',
          widgets_values: ['new.safetensors', 'default']
        }
      ]
    }

    const result = diffTemplateWorkflow(base, current)
    expect(result.summary.widgetChanges).toBe(1)
    const change = result.changes.find(c => c.kind === 'widget')
    expect(change).toBeTruthy()
    if (change?.kind !== 'widget') return
    expect(change.labels).toContain('widgets_values[0]')
    expect(change.oldDisplay).toBe('old.safetensors')
    expect(change.newDisplay).toBe('new.safetensors')
  })

  it('surfaces widgets_values_named-only changes (e.g. unet_name)', () => {
    const base = {
      nodes: [
        {
          id: 239,
          type: 'UNETLoader',
          widgets_values: ['wan_animate_2_distill_int8_convrot.safetensors', 'default'],
          widgets_values_named: {
            unet_name: 'wan_animate_2_int8_convrot.safetensors',
            weight_dtype: 'default'
          }
        }
      ]
    }
    const current = {
      nodes: [
        {
          id: 239,
          type: 'UNETLoader',
          widgets_values: ['wan_animate_2_distill_int8_convrot.safetensors', 'default'],
          widgets_values_named: {
            unet_name: 'wan_animate_2_distill_int8_convrot.safetensors',
            weight_dtype: 'default'
          }
        }
      ]
    }

    const result = diffTemplateWorkflow(base, current)
    expect(result.summary.widgetChanges).toBe(1)
    const change = result.changes.find(c => c.kind === 'widget')
    expect(change).toBeTruthy()
    if (change?.kind !== 'widget') return
    expect(change.labels.some(l => l.includes('unet_name'))).toBe(true)
    expect(change.oldDisplay).toBe('wan_animate_2_int8_convrot.safetensors')
    expect(change.newDisplay).toBe('wan_animate_2_distill_int8_convrot.safetensors')
  })

  it('merges matching widgets_values and widgets_values_named transitions', () => {
    const merged = mergeWidgetTransitions([
      { label: 'widgets_values[0]', oldValue: 'a', newValue: 'b' },
      { label: 'widgets_values_named.unet_name', oldValue: 'a', newValue: 'b' },
      { label: 'widgets_values_named.weight_dtype', oldValue: 'fp8', newValue: 'default' }
    ])
    expect(merged).toHaveLength(2)
    const unet = merged.find(m => m.oldValue === 'a' && m.newValue === 'b')
    expect(unet?.labels).toEqual(expect.arrayContaining([
      'widgets_values[0]',
      'widgets_values_named.unet_name'
    ]))
  })

  it('reports properties.models added and URL changes', () => {
    const base = {
      nodes: [
        {
          id: 5,
          type: 'UNETLoader',
          properties: {
            models: [
              {
                name: 'old.safetensors',
                url: 'https://example.com/old.safetensors',
                directory: 'diffusion_models'
              }
            ]
          }
        }
      ]
    }
    const current = {
      nodes: [
        {
          id: 5,
          type: 'UNETLoader',
          properties: {
            models: [
              {
                name: 'old.safetensors',
                url: 'https://example.com/old-v2.safetensors',
                directory: 'diffusion_models'
              },
              {
                name: 'extra.safetensors',
                url: 'https://example.com/extra.safetensors',
                directory: 'diffusion_models'
              }
            ]
          }
        }
      ]
    }

    const result = diffTemplateWorkflow(base, current)
    expect(result.summary.modelChanges).toBe(1)
    const change = result.changes.find(c => c.kind === 'models')
    expect(change).toBeTruthy()
    if (change?.kind !== 'models') return
    expect(change.added.map(m => m.name)).toContain('extra.safetensors')
    expect(change.urlChanged).toHaveLength(1)
    expect(change.urlChanged[0].old.url).toContain('old.safetensors')
    expect(change.urlChanged[0].new.url).toContain('old-v2.safetensors')
  })

  it('reports node added and removed', () => {
    const base = {
      nodes: [
        { id: 1, type: 'LoadImage', title: 'Input' },
        { id: 2, type: 'SaveImage', title: 'Out' }
      ]
    }
    const current = {
      nodes: [
        { id: 1, type: 'LoadImage', title: 'Input' },
        { id: 3, type: 'VAELoader', title: 'VAE' }
      ]
    }

    const result = diffTemplateWorkflow(base, current)
    expect(result.summary.nodeRemoved).toBe(1)
    expect(result.summary.nodeAdded).toBe(1)
    expect(result.changes.some(c => c.kind === 'node_removed' && c.nodeId === 2)).toBe(true)
    expect(result.changes.some(c => c.kind === 'node_added' && c.nodeId === 3)).toBe(true)
  })

  it('reports subgraph note and widget changes with subgraph scope', () => {
    const base = {
      nodes: [],
      definitions: {
        subgraphs: [
          {
            id: 'sg-1',
            name: 'Motion Transfer',
            nodes: [
              {
                id: 50,
                type: 'MarkdownNote',
                title: 'Inner note',
                widgets_values: ['hello']
              },
              {
                id: 51,
                type: 'UNETLoader',
                widgets_values: ['a.safetensors'],
                widgets_values_named: { unet_name: 'a.safetensors' }
              }
            ]
          }
        ]
      }
    }
    const current = {
      nodes: [],
      definitions: {
        subgraphs: [
          {
            id: 'sg-1',
            name: 'Motion Transfer',
            nodes: [
              {
                id: 50,
                type: 'MarkdownNote',
                title: 'Inner note',
                widgets_values: ['hello world']
              },
              {
                id: 51,
                type: 'UNETLoader',
                widgets_values: ['b.safetensors'],
                widgets_values_named: { unet_name: 'b.safetensors' }
              }
            ]
          }
        ]
      }
    }

    const result = diffTemplateWorkflow(base, current)
    expect(result.summary.noteChanges).toBe(1)
    expect(result.summary.widgetChanges).toBeGreaterThanOrEqual(1)

    const note = result.changes.find(c => c.kind === 'note')
    expect(note?.kind === 'note' && note.scope.label).toBe('Subgraph: Motion Transfer')

    const widget = result.changes.find(c => c.kind === 'widget')
    expect(widget?.kind === 'widget' && widget.scope.label).toBe('Subgraph: Motion Transfer')
  })

  it('returns unchanged for equal docs, new for null base, deleted for null current', () => {
    const doc = { nodes: [{ id: 1, type: 'LoadImage' }] }

    const unchanged = diffTemplateWorkflow(doc, structuredClone(doc))
    expect(unchanged.status).toBe('unchanged')
    expect(unchanged.changes).toEqual([])

    const created = diffTemplateWorkflow(null, doc)
    expect(created.status).toBe('new')
    expect(created.overview?.nodeCount).toBe(1)

    const deleted = diffTemplateWorkflow(doc, null)
    expect(deleted.status).toBe('deleted')
    expect(deleted.overview?.nodeCount).toBe(1)
  })

  it('extracts note text from widgets_values_named.text', () => {
    expect(
      extractNoteText({
        widgets_values: ['array text'],
        widgets_values_named: { text: 'named text' }
      })
    ).toBe('named text')
  })

  it('diffModelLists detects renamed entries by shared URL', () => {
    const result = diffModelLists(
      [{ name: 'old-name.safetensors', url: 'https://x/same' }],
      [{ name: 'new-name.safetensors', url: 'https://x/same' }]
    )
    expect(result?.renamed).toHaveLength(1)
    expect(result?.added).toHaveLength(0)
    expect(result?.removed).toHaveLength(0)
  })
})
