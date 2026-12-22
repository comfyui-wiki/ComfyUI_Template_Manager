import { describe, expect, it } from 'vitest'
import {
  aggregateCiIssues,
  extractTemplateNameFromMessage,
  parsePerTemplateCheckOutput,
  parseRepoLevelCheckOutput,
  parseValidateTemplatesOutput,
  templateKeyFromFilename
} from '../../server/utils/ci-checks'

const VALIDATE_TEMPLATES_FAILURE = `
🔍 Validating ComfyUI Workflow Templates...
   Templates directory: /tmp/templates
   Found 2 index files: ['index.json', 'index.zh.json']

1️⃣  Validating all index files against JSON schema...
   Validating index.json...
     ✅ index.json schema validation passed
   ✅ All index files passed schema validation

2️⃣  Checking file consistency...
   ❌ File consistency check failed

Warnings:
  ⚠️  Media file not referenced in index.json: orphan_preview-1.webp
  ⚠️  Media file not referenced in index.json: leftover.png

==================================================
❌ Validation failed with 6 error(s):

   • Referenced workflow file not found: missing_workflow.json
   • Missing required thumbnail: broken_thumb-1.webp
   • Workflow file not referenced in index.json: stray_template.json
   • index.json: Schema validation error: 'title' is a required property
   • index.zh.json: template in index.json is missing: locale_gap
   • FAIL: deprecated_models.json has 2 models in top-level 'models' array
   •   → Suggestion: Move models to node properties for these model loader nodes:
`

const VALIDATE_TEMPLATES_PASS_WITH_WARNINGS = `
==================================================
Warnings:
  ⚠️  Media file not referenced in index.json: extra-1.webp

✅ All validations passed with 1 warning(s)!
`

const NOTES_OUTPUT = `
templates/flux_schnell.json
  HINT [note_not_written] template has no model note listing loaded models: flux1-schnell-fp8.safetensors
templates/broken_notes.json
  ERROR [note_missing_model] model note is missing flux.safetensors
  PRE-EXISTING ERROR [widget_named_mismatch] named widget does not match positional value (non-blocking)
  HINT [note_not_written] template has no model note listing loaded models: vae.safetensors

==================================================
Templates scanned: 2
Total errors: 2
Errors: 1
Hints: 2
❌ Template note validation failed with new error(s).
`

const SUBGRAPH_OUTPUT = `
templates/video_demo.json
  ERROR [name_model_size] subgraph name does not match loaded model size

==================================================
Templates scanned: 1
Total errors: 1
Errors: 1
❌ Subgraph label validation failed with new error(s).
`

describe('templateKeyFromFilename', () => {
  it('strips templates/ and .json, and skips index files', () => {
    expect(templateKeyFromFilename('templates/flux_schnell.json')).toBe('flux_schnell')
    expect(templateKeyFromFilename('sdxl_simple_example.json')).toBe('sdxl_simple_example')
    expect(templateKeyFromFilename('templates/index.json')).toBeUndefined()
    expect(templateKeyFromFilename('index.zh.json')).toBeUndefined()
    expect(templateKeyFromFilename('index.mcp.json')).toBeUndefined()
  })
})

describe('extractTemplateNameFromMessage', () => {
  it('maps common validate_templates lines to template names', () => {
    expect(extractTemplateNameFromMessage('Referenced workflow file not found: missing_workflow.json')).toBe('missing_workflow')
    expect(extractTemplateNameFromMessage('Referenced workflow file not found: templates/missing_workflow.json')).toBe('missing_workflow')
    expect(extractTemplateNameFromMessage('Missing required thumbnail: broken_thumb-1.webp')).toBe('broken_thumb')
    expect(extractTemplateNameFromMessage('Workflow file not referenced in index.json: stray_template.json')).toBe('stray_template')
    expect(extractTemplateNameFromMessage('flux_schnell.json: failed to parse JSON - Unexpected token')).toBe('flux_schnell')
  })

  it('keeps repo-level index lines unmapped', () => {
    expect(extractTemplateNameFromMessage("index.json: Schema validation error: 'title' is a required property")).toBeUndefined()
    expect(extractTemplateNameFromMessage('index.zh.json: Failed to load - boom')).toBeUndefined()
  })
})

describe('parseValidateTemplatesOutput', () => {
  it('parses the failure summary and warnings, mapping template names when clear', () => {
    const issues = parseValidateTemplatesOutput(VALIDATE_TEMPLATES_FAILURE)
    const errors = issues.filter(issue => issue.severity === 'error')
    const warnings = issues.filter(issue => issue.severity === 'warning')

    expect(errors.map(issue => issue.message)).toEqual([
      'Referenced workflow file not found: missing_workflow.json',
      'Missing required thumbnail: broken_thumb-1.webp',
      'Workflow file not referenced in index.json: stray_template.json',
      "index.json: Schema validation error: 'title' is a required property",
      'index.zh.json: template in index.json is missing: locale_gap',
      "FAIL: deprecated_models.json has 2 models in top-level 'models' array",
      '→ Suggestion: Move models to node properties for these model loader nodes:'
    ])

    expect(errors.find(issue => issue.message.includes('missing_workflow'))?.template).toBe('missing_workflow')
    expect(errors.find(issue => issue.message.includes('broken_thumb'))?.template).toBe('broken_thumb')
    expect(errors.find(issue => issue.message.includes('stray_template'))?.template).toBe('stray_template')
    expect(errors.find(issue => issue.message.startsWith('index.json:'))?.template).toBeUndefined()
    expect(errors.find(issue => issue.message.includes('locale_gap'))?.template).toBe('locale_gap')
    expect(errors.find(issue => issue.message.startsWith('FAIL:'))?.template).toBe('deprecated_models')
    expect(errors.find(issue => issue.message.startsWith('→'))?.template).toBe('deprecated_models')

    expect(warnings).toHaveLength(2)
    expect(warnings[0].template).toBe('orphan_preview')
    expect(warnings[1].template).toBeUndefined()
    expect(warnings[1].message).toContain('leftover.png')
  })

  it('parses warnings even when validation still passes', () => {
    const issues = parseValidateTemplatesOutput(VALIDATE_TEMPLATES_PASS_WITH_WARNINGS)
    expect(issues).toHaveLength(1)
    expect(issues[0].severity).toBe('warning')
    expect(issues[0].template).toBe('extra')
  })
})

describe('parsePerTemplateCheckOutput', () => {
  it('parses ERROR / HINT blocks and treats PRE-EXISTING ERROR as non-blocking', () => {
    const issues = parsePerTemplateCheckOutput(NOTES_OUTPUT, 'validate-template-notes', 'Notes')
    expect(issues).toHaveLength(4)

    const flux = issues.filter(issue => issue.template === 'flux_schnell')
    expect(flux).toHaveLength(1)
    expect(flux[0].severity).toBe('hint')
    expect(flux[0].kind).toBe('note_not_written')

    const broken = issues.filter(issue => issue.template === 'broken_notes')
    expect(broken.map(issue => issue.severity)).toEqual(['error', 'hint', 'hint'])
    expect(broken[1].message).toContain('PRE-EXISTING ERROR')
    expect(broken[1].kind).toBe('widget_named_mismatch')
  })

  it('parses subgraph ERROR blocks', () => {
    const issues = parsePerTemplateCheckOutput(SUBGRAPH_OUTPUT, 'validate-subgraph-labels', 'Subgraph labels')
    expect(issues).toEqual([
      expect.objectContaining({
        template: 'video_demo',
        severity: 'error',
        kind: 'name_model_size'
      })
    ])
  })
})

describe('parseRepoLevelCheckOutput', () => {
  it('returns no issues on success and a repo-level error on failure', () => {
    expect(parseRepoLevelCheckOutput('index.json is up to date\n', '', 0, 'sync-is-app', 'isApp sync')).toEqual([])

    const failed = parseRepoLevelCheckOutput('', 'bundles.json is missing template assignments for: foo\n', 1, 'sync-bundles', 'Bundles')
    expect(failed).toHaveLength(1)
    expect(failed[0].template).toBeUndefined()
    expect(failed[0].severity).toBe('error')
    expect(failed[0].message).toContain('missing template assignments')
  })
})

describe('aggregateCiIssues', () => {
  it('groups template issues and ignores repo-level lines in template buckets', () => {
    const checks = [
      {
        id: 'validate-templates',
        title: 'Templates',
        status: 'fail' as const,
        exitCode: 1,
        durationMs: 10,
        summary: 'failed',
        issues: parseValidateTemplatesOutput(VALIDATE_TEMPLATES_FAILURE)
      },
      {
        id: 'validate-template-notes',
        title: 'Notes',
        status: 'fail' as const,
        exitCode: 1,
        durationMs: 10,
        summary: 'failed',
        issues: parsePerTemplateCheckOutput(NOTES_OUTPUT, 'validate-template-notes', 'Notes')
      }
    ]

    const aggregated = aggregateCiIssues(checks)
    expect(aggregated.templates.missing_workflow.errors).toHaveLength(1)
    expect(aggregated.templates.flux_schnell.hints).toHaveLength(1)
    expect(aggregated.templates.broken_notes.errors).toHaveLength(1)
    expect(aggregated.templates.broken_notes.hints.length).toBeGreaterThan(0)
    expect(aggregated.errorTemplates).toBeGreaterThan(0)
    expect(aggregated.hintTemplates).toBeGreaterThan(0)
    expect(aggregated.templates.index).toBeUndefined()
  })
})
